const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

function parseTimeMs(timeStr) {
  if (!timeStr) return NaN;
  return new Date(String(timeStr).replace(/-/g, '/')).getTime();
}

function normalizeHistoryItem(item) {
  if (!item || !item.time) return null;
  const ts = item.ts !== undefined ? Number(item.ts) : parseTimeMs(item.time);
  if (!Number.isFinite(ts)) return null;

  let isGrid;
  if (item.isGridOnline !== undefined) isGrid = Boolean(item.isGridOnline);
  else if (item.vacr !== undefined) isGrid = num(item.vacr) > 50;
  else isGrid = num(item.gridImport ?? item.pToUser) > 5;

  let loadW = item.consumption !== undefined ? num(item.consumption)
    : (num(item.consumptionPower) || (num(item.peps) || num(item.pLoad)));

  let batDisW = num(item.pDisCharge);
  let batChgW = num(item.pCharge);
  if (item.batteryDischarging !== undefined) {
    batDisW = Math.max(0, num(item.batteryDischarging));
    batChgW = Math.max(0, -num(item.batteryDischarging));
  } else if (item.batteryDischarge !== undefined || item.batteryCharge !== undefined) {
    batDisW = num(item.batteryDischarge);
    batChgW = num(item.batteryCharge);
  }

  let gridImportW = num(item.pToUser);
  if (item.gridImport !== undefined) gridImportW = num(item.gridImport);
  else if (item.gridPower !== undefined) gridImportW = Math.max(0, -num(item.gridPower));

  const soc = num(String(item.soc ?? '').replace('%', ''));
  const tPart = String(item.time).includes(' ') ? String(item.time).split(' ')[1] : String(item.time);
  const [hh, mm, ss] = tPart.split(':').map(Number);
  const secOfDay = Number.isFinite(hh) ? hh * 3600 + (mm || 0) * 60 + (ss || 0) : new Date(ts).getSeconds();
  return { time: item.time, ts, secOfDay, mode: isGrid ? 'grid' : 'battery', loadW: Math.max(0, loadW), batDisW, batChgW, gridImportW, soc };
}

/** Builds Grid vs Battery intervals, totals, outage counts and energy per interval. */
export function analyzePowerSourceHistory(items, dateStr = '') {
  const parsed = (items || []).map(normalizeHistoryItem).filter(Boolean).sort((a, b) => a.ts - b.ts);
  const intervals = [];
  const groups = [];

  for (let i = 0; i < parsed.length; i++) {
    const cur = parsed[i];
    const next = i < parsed.length - 1 ? parsed[i + 1] : null;
    let dtSec = 360;
    if (next) {
      const diff = Math.floor((next.ts - cur.ts) / 1000);
      if (diff > 0 && diff <= 1800) dtSec = diff;
    }
    const dtH = dtSec / 3600;
    const last = groups[groups.length - 1];
    const seg = {
      loadAvgW: cur.loadW,
      disKwh: (cur.batDisW * dtH) / 1000,
      chgKwh: (cur.batChgW * dtH) / 1000,
      gridKwh: (cur.gridImportW * dtH) / 1000,
      consKwh: (cur.loadW * dtH) / 1000,
      weightedLoad: cur.loadW * dtSec,
      maxLoadW: cur.loadW,
    };

    if (!last || last.mode !== cur.mode) {
      groups.push({
        mode: cur.mode, startTime: cur.time, endTime: next ? next.time : cur.time,
        startSoc: cur.soc, endSoc: next ? next.soc : cur.soc, startSecOfDay: cur.secOfDay,
        durationSec: dtSec, ...seg,
      });
    } else {
      last.endTime = next ? next.time : cur.time;
      last.endSoc = next ? next.soc : cur.soc;
      last.durationSec += dtSec;
      last.weightedLoad += cur.loadW * dtSec;
      last.maxLoadW = Math.max(last.maxLoadW, cur.loadW);
      last.disKwh += seg.disKwh;
      last.chgKwh += seg.chgKwh;
      last.gridKwh += seg.gridKwh;
      last.consKwh += seg.consKwh;
    }
  }

  const totals = { batterySec: 0, gridSec: 0, outages: 0, significantOutages: 0, longestBatterySec: 0, longestGridSec: 0, disKwh: 0, chgKwh: 0, gridKwh: 0, consKwh: 0 };
  const r2 = (v) => Math.round(v * 100) / 100;

  for (const g of groups) {
    const startPct = Math.min(100, (g.startSecOfDay / 86400) * 100);
    const widthPct = Math.max(0, Math.min(100 - startPct, (g.durationSec / 86400) * 100));
    const startSoc = Math.round(g.startSoc);
    const endSoc = Math.round(g.endSoc);
    if (g.mode === 'battery') {
      totals.batterySec += g.durationSec;
      totals.outages += 1;
      if (g.durationSec >= 300) totals.significantOutages += 1;
      totals.longestBatterySec = Math.max(totals.longestBatterySec, g.durationSec);
    } else {
      totals.gridSec += g.durationSec;
      totals.longestGridSec = Math.max(totals.longestGridSec, g.durationSec);
    }
    totals.disKwh += g.disKwh;
    totals.chgKwh += g.chgKwh;
    totals.gridKwh += g.gridKwh;
    totals.consKwh += g.consKwh;

    intervals.push({
      date: dateStr || String(g.startTime).slice(0, 10),
      mode: g.mode, startTime: g.startTime, endTime: g.endTime,
      startPct: Number(startPct.toFixed(3)), widthPct: Number(widthPct.toFixed(3)),
      durationSec: g.durationSec, startSoc, endSoc, socDelta: endSoc - startSoc,
      avgLoadW: g.durationSec > 0 ? Math.round(g.weightedLoad / g.durationSec) : 0,
      maxLoadW: Math.round(g.maxLoadW),
      batteryDischargeKwh: r2(g.disKwh), batteryChargeKwh: r2(g.chgKwh),
      gridImportKwh: r2(g.gridKwh), consumptionKwh: r2(g.consKwh),
    });
  }

  const trackedSec = totals.batterySec + totals.gridSec;
  const batterySharePct = trackedSec > 0 ? Math.round((totals.batterySec / trackedSec) * 100) : 0;
  return {
    totalBatterySec: totals.batterySec,
    totalGridSec: totals.gridSec,
    batterySharePct,
    gridSharePct: 100 - batterySharePct,
    outagesCount: totals.outages,
    significantOutagesCount: totals.significantOutages,
    longestBatterySec: totals.longestBatterySec,
    longestGridSec: totals.longestGridSec,
    totalBatteryDischargeKwh: r2(totals.disKwh),
    totalBatteryChargeKwh: r2(totals.chgKwh),
    totalGridImportKwh: r2(totals.gridKwh),
    totalConsumptionKwh: r2(totals.consKwh),
    intervals,
  };
}
