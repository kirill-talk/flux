import { parseLocalTimeToTs, getTimeInfo } from '../timeInfo.js';

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

function normalizeHistoryItem(item, tzOffsetMinutes) {
  if (!item || (!item.time && !item.ts)) return null;
  const ts = Number.isFinite(Number(item.ts)) ? Number(item.ts) : parseLocalTimeToTs(item.time, tzOffsetMinutes);
  if (!Number.isFinite(ts)) return null;

  let isGrid;
  if (item.isGridOnline !== undefined) isGrid = Boolean(item.isGridOnline);
  else if (item.vacr !== undefined) isGrid = num(item.vacr) > 50;
  else isGrid = num(item.gridImport ?? item.pToUser) > 5;

  const loadW = item.consumption !== undefined ? num(item.consumption)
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
  const tInfo = getTimeInfo(tzOffsetMinutes, ts);
  const timeStr = String(item.time || tInfo.timeStr);
  return { time: timeStr, dateLocal: tInfo.dateStr, ts, mode: isGrid ? 'grid' : 'battery', loadW: Math.max(0, loadW), batDisW, batChgW, gridImportW, soc };
}

function localDayStartTs(ts, tzOffsetMinutes) {
  const dateStr = getTimeInfo(tzOffsetMinutes, ts).dateStr;
  return parseLocalTimeToTs(`${dateStr} 00:00:00`, tzOffsetMinutes);
}

function localTimeStrFromTs(ts, tzOffsetMinutes) {
  return getTimeInfo(tzOffsetMinutes, ts).timeStr;
}

/** Builds Grid vs Battery intervals, totals, outage counts and energy per interval (multi-day safe). */
export function analyzePowerSourceHistory(items, dateStr = '', options = {}) {
  const nowMs = Number.isFinite(options.nowMs) ? options.nowMs : Date.now();
  const tzOffset = Number.isFinite(options.tzOffsetMinutes) ? options.tzOffsetMinutes : 120;
  const parsed = (items || []).map((it) => normalizeHistoryItem(it, tzOffset)).filter(Boolean).sort((a, b) => a.ts - b.ts);
  const intervals = [];
  const groups = [];

  for (let i = 0; i < parsed.length; i++) {
    const cur = parsed[i];
    const next = i < parsed.length - 1 ? parsed[i + 1] : null;
    const diffSec = next ? Math.floor((next.ts - cur.ts) / 1000) : 0;
    const continuous = Boolean(next) && diffSec > 0 && diffSec <= 1800;

    let endTs;
    if (continuous) endTs = next.ts;
    else if (next) endTs = cur.ts + 300 * 1000;
    else {
      const dayEndTs = localDayStartTs(cur.ts, tzOffset) + 86400000;
      endTs = Math.min(nowMs, dayEndTs, cur.ts + 300 * 1000);
    }
    endTs = Math.max(cur.ts, endTs);

    const weightSec = continuous ? diffSec : 0;
    const dtH = weightSec / 3600;
    const last = groups[groups.length - 1];
    const breakGap = Boolean(last) && (cur.ts - last._lastTs) > 1800000;

    if (!last || last.mode !== cur.mode || breakGap) {
      groups.push({
        mode: cur.mode, startTs: cur.ts, endTs, startTime: cur.time,
        endTime: continuous ? next.time : localTimeStrFromTs(endTs, tzOffset),
        dateLocal: cur.dateLocal, startSoc: cur.soc, endSoc: next ? next.soc : cur.soc,
        weightSec, weightedLoad: cur.loadW * weightSec, maxLoadW: cur.loadW,
        disKwh: (cur.batDisW * dtH) / 1000, chgKwh: (cur.batChgW * dtH) / 1000,
        gridKwh: (cur.gridImportW * dtH) / 1000, consKwh: (cur.loadW * dtH) / 1000,
        _lastTs: cur.ts,
      });
    } else {
      last.endTs = endTs;
      last.endTime = continuous ? next.time : localTimeStrFromTs(endTs, tzOffset);
      last.endSoc = next ? next.soc : cur.soc;
      last.weightSec += weightSec;
      last.weightedLoad += cur.loadW * weightSec;
      last.maxLoadW = Math.max(last.maxLoadW, cur.loadW);
      last.disKwh += (cur.batDisW * dtH) / 1000;
      last.chgKwh += (cur.batChgW * dtH) / 1000;
      last.gridKwh += (cur.gridImportW * dtH) / 1000;
      last.consKwh += (cur.loadW * dtH) / 1000;
      last._lastTs = cur.ts;
    }
  }

  const totals = { batterySec: 0, gridSec: 0, outages: 0, significantOutages: 0, longestBatterySec: 0, longestGridSec: 0, disKwh: 0, chgKwh: 0, gridKwh: 0, consKwh: 0 };
  const r2 = (v) => Math.round(v * 100) / 100;

  for (const g of groups) {
    const durationSec = Math.max(0, Math.round((g.endTs - g.startTs) / 1000));
    const dayStartTs = parseLocalTimeToTs(`${g.dateLocal} 00:00:00`, tzOffset);
    const startPct = Math.max(0, Math.min(100, ((g.startTs - dayStartTs) / 86400000) * 100));
    const widthPct = Math.max(0, Math.min(100 - startPct, (durationSec / 86400) * 100));
    const startSoc = Math.round(g.startSoc);
    const endSoc = Math.round(g.endSoc);
    if (g.mode === 'battery') {
      totals.batterySec += durationSec;
      totals.outages += 1;
      if (durationSec >= 300) totals.significantOutages += 1;
      totals.longestBatterySec = Math.max(totals.longestBatterySec, durationSec);
    } else {
      totals.gridSec += durationSec;
      totals.longestGridSec = Math.max(totals.longestGridSec, durationSec);
    }
    totals.disKwh += g.disKwh;
    totals.chgKwh += g.chgKwh;
    totals.gridKwh += g.gridKwh;
    totals.consKwh += g.consKwh;

    intervals.push({
      date: g.dateLocal || dateStr || String(g.startTime).slice(0, 10),
      mode: g.mode, startTime: g.startTime, endTime: g.endTime,
      startTs: g.startTs, endTs: g.endTs,
      startPct: Number(startPct.toFixed(3)), widthPct: Number(widthPct.toFixed(3)),
      durationSec, startSoc, endSoc, socDelta: endSoc - startSoc,
      avgLoadW: g.weightSec > 0 ? Math.round(g.weightedLoad / g.weightSec) : 0,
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
