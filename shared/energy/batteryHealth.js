const RATED_CYCLES_TO_80_SOH = 6000;
const CYCLE_LOSS_PER_CYCLE = 20 / RATED_CYCLES_TO_80_SOH;
const CALENDAR_AGING_PER_YEAR = 0.3;
const NOMINAL_MODULE_KWH = 2.4;

// Expansion history for the owner's 3x Dyness B4850 pack:
// B1 solo from 2025-11-16, expanded to 2x on 2026-02-14 (257.5 kWh discharged), to 3x on 2026-11-24 (589.2 kWh).
const SOLO_DISCHARGE_KWH = 257.5;
const DUAL_DISCHARGE_KWH = 589.2;
const START_MS = [
  new Date('2025-11-16T00:00:00').getTime(),
  new Date('2026-02-14T15:24:00').getTime(),
  new Date('2026-11-24T19:42:00').getTime(),
];
export const COMMISSION_LABELS = ['16 Nov 2025', '14 Feb 2026', '24 Nov 2026'];

function refTimestampMs(latestRow, liveData) {
  if (liveData?.fetchedAt) return Number(liveData.fetchedAt);
  const raw = liveData?.deviceTime || latestRow?.time;
  const t = raw ? new Date(String(raw).replace(/-/g, '/')).getTime() : NaN;
  return Number.isFinite(t) ? t : Date.now();
}

export function calculateBatteryHealth(latestRow = {}, liveData = {}, status = null) {
  const bmsCycleReported = parseInt(liveData?.bmsCycleCnt ?? latestRow?.bmsCycleCnt, 10) || 0;
  const batParallel = String(liveData?.batParallelNum ?? status?.plant?.inverters?.[0]?.batParallelNum ?? '');
  const batCapacityStr = String(liveData?.batCapacity ?? '');
  const isOwnerDynessPack = liveData?.source === 'dongle' || (
    Boolean(status?.dongleEnabled) && bmsCycleReported === 0
    && (batParallel === '2' || batParallel === '3' || batParallel === '')
    && (!batCapacityStr || batCapacityStr === '100' || batCapacityStr === '150')
  );

  const parsedDisChg = parseFloat(liveData?.eDisChgAll ?? latestRow?.eDisChgAll);
  const parsedChg = parseFloat(liveData?.eChgAll ?? latestRow?.eChgAll);
  const totalDisChgKwh = Number.isFinite(parsedDisChg) && parsedDisChg > 0 ? parsedDisChg : 0;
  const totalChgKwh = Number.isFinite(parsedChg) && parsedChg > 0 ? parsedChg : 0;

  if (isOwnerDynessPack) {
    const soloKwh = Math.min(totalDisChgKwh, SOLO_DISCHARGE_KWH);
    const dualKwh = Math.max(0, Math.min(totalDisChgKwh, DUAL_DISCHARGE_KWH) - SOLO_DISCHARGE_KWH);
    const tripleKwh = Math.max(0, totalDisChgKwh - DUAL_DISCHARGE_KWH);

    const moduleKwh = [
      soloKwh + dualKwh / 2 + tripleKwh / 3,
      dualKwh / 2 + tripleKwh / 3,
      tripleKwh / 3,
    ].map((v) => Math.round(v * 10) / 10);
    const cycles = moduleKwh.map((kwh) => Math.round(kwh / NOMINAL_MODULE_KWH));
    const refMs = refTimestampMs(latestRow, liveData);
    const msYear = 365.25 * 24 * 3600 * 1000;
    const sohNums = cycles.map((cyc, i) => {
      const years = Math.max(0, (refMs - START_MS[i]) / msYear);
      return Math.max(0, Math.min(100, 100 - cyc * CYCLE_LOSS_PER_CYCLE - years * CALENDAR_AGING_PER_YEAR));
    });
    const avgSoh = sohNums.reduce((a, b) => a + b, 0) / 3;
    const avgCycles = Math.round(cycles.reduce((a, b) => a + b, 0) / 3);

    return {
      isSplitModules: true,
      model: '3× Dyness B4850',
      modules: moduleKwh.map((kwh, i) => ({
        id: `B${i + 1}`,
        soh: sohNums[i].toFixed(1),
        cycles: cycles[i],
        kwh,
        commissionLabel: COMMISSION_LABELS[i],
      })),
      avgSoh: avgSoh.toFixed(1),
      avgCycles,
      totalDisChgKwh: Math.round(totalDisChgKwh * 10) / 10,
      totalChgKwh: Math.round(totalChgKwh * 10) / 10,
    };
  }

  const capacityAh = parseFloat(liveData?.batCapacity) || 150;
  const parallelNum = parseInt(batParallel, 10) || 1;
  const packKwh = (capacityAh * 48) / 1000;
  const avgCycles = bmsCycleReported > 0 ? bmsCycleReported : (packKwh > 0 ? Math.round(totalDisChgKwh / packKwh) : 0);
  const soh = Math.max(0, Math.min(100, 100 - avgCycles * CYCLE_LOSS_PER_CYCLE)).toFixed(1);
  return {
    isSplitModules: false,
    model: parallelNum > 1 ? `${parallelNum}× LiFePO4 (${capacityAh}Ah)` : `LiFePO4 (${capacityAh}Ah)`,
    modules: [{ id: 'Pack', soh, cycles: avgCycles, kwh: Math.round(totalDisChgKwh * 10) / 10, commissionLabel: null }],
    avgSoh: soh,
    avgCycles,
    totalDisChgKwh: Math.round(totalDisChgKwh * 10) / 10,
    totalChgKwh: Math.round(totalChgKwh * 10) / 10,
  };
}
