import { integrateEnergy } from '../../shared/energy/energyIntegrate.js';
import { analyzePowerSourceHistory } from '../../shared/energy/sourceHistory.js';
import { computeGridQualityStats } from '../../shared/energy/gridQuality.js';
import { DEFAULT_TARIFFS } from '../../shared/constants.js';
import { hourInOffset, getTimeInfo } from '../../shared/timeInfo.js';

export function dayBoundsUtc(dateStr, tzOffsetMinutes = 120) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const startTs = Date.UTC(y, (m || 1) - 1, d || 1, 0, 0, 0) - tzOffsetMinutes * 60 * 1000;
  return { startTs, endTs: startTs + 86400 * 1000 };
}

export function chooseBucketSec(rangeDays) {
  if (rangeDays <= 1) return 1800;
  if (rangeDays <= 7) return 3600 * 6;
  return 86400;
}

function rateForTs(ts, tariffs, tzOffset) {
  const h = hourInOffset(ts, tzOffset);
  return (h >= 23 || h < 7) ? tariffs.night : tariffs.day;
}

const r2 = (v) => Math.round(v * 100) / 100;
const avg = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0);

/** Builds equalizer buckets (30-min for 1D, 6h for 7D, daily for 30D) and summary KPIs. */
export function buildConsumptionSeries(points, { fromDate, toDate, tzOffsetMinutes = 120, tariffs = DEFAULT_TARIFFS }) {
  const fromTs = dayBoundsUtc(fromDate, tzOffsetMinutes).startTs;
  const toTs = dayBoundsUtc(toDate, tzOffsetMinutes).endTs;
  const rangeDays = Math.max(1, Math.round((toTs - fromTs) / 86400000));
  const bucketSec = chooseBucketSec(rangeDays);
  const bucketMs = bucketSec * 1000;
  const dm = (s) => s.slice(8, 10) + '.' + s.slice(5, 7);
  const labelOf = (ts) => {
    const info = getTimeInfo(tzOffsetMinutes, ts);
    return rangeDays <= 1 ? info.timeOnly.slice(0, 5) : dm(info.dateStr);
  };
  const rangeLabelOf = (bStart, bEnd) => {
    const s = getTimeInfo(tzOffsetMinutes, bStart);
    const e = getTimeInfo(tzOffsetMinutes, bEnd);
    if (rangeDays <= 1) return `${s.timeOnly.slice(0, 5)} – ${e.timeOnly.slice(0, 5)}`;
    if (rangeDays <= 7) return `${dm(s.dateStr)} ${s.timeOnly.slice(0, 5)} – ${s.dateStr === e.dateStr ? '' : `${dm(e.dateStr)} `}${e.timeOnly.slice(0, 5)}`;
    return `${dm(s.dateStr)}.${s.dateStr.slice(0, 4)}`;
  };

  const sorted = [...(points || [])].filter((p) => p.ts >= fromTs && p.ts < toTs).sort((a, b) => a.ts - b.ts);
  const buckets = [];
  const allForIntegrate = [];

  for (let bStart = fromTs; bStart < toTs; bStart += bucketMs) {
    const bEnd = Math.min(toTs, bStart + bucketMs);
    const inside = sorted.filter((p) => p.ts >= bStart && p.ts < bEnd);
    const tInfoStart = getTimeInfo(tzOffsetMinutes, bStart);
    const tInfoEnd = getTimeInfo(tzOffsetMinutes, bEnd);
    const midTs = bStart + (bEnd - bStart) / 2;

    if (!inside.length) {
      buckets.push({
        label: labelOf(bStart),
        rangeLabel: rangeLabelOf(bStart, bEnd),
        startTs: bStart, endTs: bEnd, hasData: false,
        loadW: 0, chargeW: 0, invW: 0, gridW: 0, dischargeW: 0,
        soc: null, socDelta: 0, costUah: 0,
      });
      continue;
    }

    const loadW = Math.round(avg(inside.map((p) => p.consumption || 0)));
    const chargeW = Math.round(avg(inside.map((p) => p.batteryCharge || 0)));
    const gridW = Math.round(avg(inside.map((p) => p.gridImport || 0)));
    const dischargeW = Math.round(avg(inside.map((p) => p.batteryDischarge || 0)));
    const pvW = Math.round(avg(inside.map((p) => p.solarPv || 0)));
    const invW = Math.max(0, Math.round(avg(inside.map((p) => Math.max(0, (p.gridImport || 0) + (p.solarPv || 0) + (p.batteryDischarge || 0) - (p.consumption || 0) - (p.batteryCharge || 0))))));
    const firstSoc = inside[0].soc;
    const lastSoc = inside[inside.length - 1].soc;
    const costUah = r2(((gridW * (bucketSec / 3600)) / 1000) * rateForTs(midTs, tariffs, tzOffsetMinutes));
    void pvW;

    buckets.push({
      label: labelOf(bStart),
      rangeLabel: rangeLabelOf(bStart, bEnd),
      startTs: bStart, endTs: bEnd, hasData: true,
      loadW, chargeW, invW, gridW, dischargeW,
      soc: Math.round(lastSoc || 0),
      socDelta: Math.round((lastSoc || 0) - (firstSoc || 0)),
      costUah,
    });

    // Representative midpoint sample for exact tariff integration across the bucket
    allForIntegrate.push(
      { ts: bStart + 1000, gridImport: gridW, consumption: loadW, batteryCharge: chargeW, batteryDischarge: dischargeW, solarPv: pvW, time: tInfoStart.timeStr },
      { ts: bEnd - 1000, gridImport: gridW, consumption: loadW, batteryCharge: chargeW, batteryDischarge: dischargeW, solarPv: pvW, time: tInfoEnd.timeStr },
    );
  }

  const energy = integrateEnergy(allForIntegrate, tariffs, tzOffsetMinutes);
  const batteryFlowNetKwh = r2(energy.batteryChargeKwh - energy.batteryDischargeKwh);
  const supplyTotal = energy.batteryDischargeKwh + energy.gridImportKwh;
  const batShare = supplyTotal > 0 ? Math.round((energy.batteryDischargeKwh / supplyTotal) * 100) : null;

  return {
    buckets,
    rangeStartTs: fromTs,
    rangeEndTs: toTs,
    rangeDays,
    bucketMinutes: bucketSec / 60,
    summary: {
      ...energy,
      batteryFlowNetKwh,
      batterySharePct: batShare ?? 0,
      gridSharePct: batShare !== null ? 100 - batShare : 0,
      autonomyPct: batShare ?? 0,
    },
  };
}

export function buildUptimeSeries(points, { dateStr, sourceState = null, nowMs = Date.now(), tzOffsetMinutes = 120 }) {
  const history = analyzePowerSourceHistory(points, dateStr, { nowMs, tzOffsetMinutes });
  const socCurve = downsampleSoc(points);
  return {
    ...history,
    socCurve,
    currentStreak: sourceState,
    generatedAt: nowMs,
  };
}

function downsampleSoc(points, maxPoints = 160) {
  const sorted = [...(points || [])].filter((p) => Number.isFinite(p.soc)).sort((a, b) => a.ts - b.ts);
  if (sorted.length <= maxPoints) return sorted.map((p) => ({ ts: p.ts, time: p.time, soc: p.soc, isGridOnline: p.isGridOnline }));
  const step = (sorted.length - 1) / (maxPoints - 1);
  return Array.from({ length: maxPoints }, (_, i) => {
    const p = sorted[Math.round(i * step)];
    return { ts: p.ts, time: p.time, soc: p.soc, isGridOnline: p.isGridOnline };
  });
}

export function buildGridSeries(points, { nominalV = 230, underVoltageV = 210 } = {}) {
  const stats = computeGridQualityStats(points, { nominalV, underVoltageV });
  const series = (points || [])
    .filter((p) => Number.isFinite(p.gridVoltageV) && p.gridVoltageV > 50)
    .map((p) => ({ ts: p.ts, time: p.time, v: Math.round(p.gridVoltageV * 10) / 10, freq: p.frequency || null }));
  return { stats, series: series.length > 600 ? series.filter((_, i) => i % Math.ceil(series.length / 600) === 0) : series };
}
