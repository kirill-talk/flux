import { parseLocalTimeToTs } from '../../shared/timeInfo.js';
import { parseInverterPoint, parseSoc } from '../../shared/energy/seriesParse.js';
import { getTimeInfo } from '../../shared/timeInfo.js';

const n = (v, d = 0) => {
  const x = parseFloat(String(v ?? '').replace('%', ''));
  return Number.isFinite(x) ? x : d;
};

export function localSampleToPoint(s) {
  return {
    ts: s.ts, time: s.time, consumption: s.consumption || 0,
    gridImport: s.gridImport || 0, gridExport: s.gridExport || 0,
    batteryCharge: s.batteryCharge || 0, batteryDischarge: s.batteryDischarge || 0,
    solarPv: s.solarPv || 0, soc: s.soc || 0,
    gridVoltageV: s.gridVoltageV || 0, frequency: s.frequency || 0,
    vEps: n(s.params?.vepsr) || null, fEps: n(s.params?.feps) || null,
    tInner: s.params?.tinner !== undefined ? n(s.params.tinner) : (s.tInner ?? null),
    tBat: s.params?.tBat !== undefined ? n(s.params.tBat) : (s.tBat ?? null),
    r1: s.params?.tradiator1 !== undefined ? n(s.params.tradiator1) : null,
    r2: s.params?.tradiator2 !== undefined ? n(s.params.tradiator2) : null,
    iBat: s.iBat ?? null,
    isGridOnline: Boolean(s.isGridOnline), source: 'local', row: s.params || null,
  };
}

export function cloudTableRowToPoint(row, tzOffsetMinutes = 120) {
  const ts = parseLocalTimeToTs(row.time, tzOffsetMinutes);
  if (!Number.isFinite(ts)) return null;
  const vac = n(row.vacr);
  const peps = n(row.peps);
  const pLoad = peps > 0 ? peps : (n(row.pLoad) || n(row.pToUser));
  const isGrid = vac > 50 || row.statusText === 'Grid on';
  return {
    ts, time: row.time, consumption: Math.max(0, pLoad),
    gridImport: n(row.pToUser), gridExport: n(row.pToGrid),
    batteryCharge: n(row.pCharge), batteryDischarge: n(row.pDisCharge),
    solarPv: n(row.ppv), soc: parseSoc(row.soc),
    gridVoltageV: isGrid ? vac : 0, frequency: n(row.fac),
    vEps: n(row.vepsr) || null, fEps: n(row.feps) || null,
    tInner: n(row.tinner) || null, tBat: n(row.tBat) || null,
    r1: n(row.tradiator1) || null, r2: n(row.tradiator2) || null,
    iBat: (row.iBat ?? row.bmsBatCurrent) !== undefined ? n(row.iBat ?? row.bmsBatCurrent) : null,
    isGridOnline: isGrid, source: 'cloud', row,
  };
}

export function cloudChartPointToPoint(point, tzOffsetMinutes = 120) {
  const p = parseInverterPoint(point);
  const ts = parseLocalTimeToTs(p.time, tzOffsetMinutes);
  if (!Number.isFinite(ts)) return null;
  const gridImport = p.gridImport;
  const isGrid = gridImport > 0 || (p.batteryCharge > 0 && p.batteryCharge > p.solarPv);
  const tInfo = getTimeInfo(tzOffsetMinutes, ts);
  const isoTime = `${tInfo.dateStr} ${tInfo.timeOnly}`;
  return {
    ts, time: p.time || isoTime, consumption: p.consumption, gridImport,
    gridExport: p.gridExport || 0, batteryCharge: p.batteryCharge, batteryDischarge: p.batteryDischarge,
    solarPv: p.solarPv, soc: p.soc, gridVoltageV: 0, frequency: 0,
    isGridOnline: isGrid, source: 'cloud', row: null,
  };
}

/** Fetches cloud table rows (with fallback to dayMultiLine) with kv-cache and stale fallback. */
export async function fetchCloudDayRows({ cloudClient, kvRepo, dateStr, serial, customCookie = null, isToday = false, tzOffsetMinutes = 120, forceRefresh = false }) {
  const cacheKey = `ctable:${serial}:${dateStr}`;
  const cached = kvRepo.getEntry(cacheKey);
  const maxAge = isToday ? 10 * 60 * 1000 : 24 * 60 * 60 * 1000;
  if (!forceRefresh && cached && Date.now() - cached.updatedAt < maxAge) {
    return { points: cached.value.map((r) => cloudTableRowToPoint(r, tzOffsetMinutes)).filter(Boolean), fromCache: true, rawRows: cached.value };
  }

  try {
    const data = await cloudClient.getDayDataTable(serial, dateStr, 1, 1440, customCookie);
    let rows = Array.isArray(data?.rows) ? data.rows : [];
    if (data?.total > rows.length && rows.length > 0) {
      const page2 = await cloudClient.getDayDataTable(serial, dateStr, 2, 1440, customCookie).catch(() => null);
      if (Array.isArray(page2?.rows)) rows = [...rows, ...page2.rows];
    }
    if (rows.length) {
      kvRepo.set(cacheKey, rows);
      return { points: rows.map((r) => cloudTableRowToPoint(r, tzOffsetMinutes)).filter(Boolean), fromCache: false, rawRows: rows };
    }
    throw new Error('Empty cloud table');
  } catch (tableErr) {
    // Fallback to dayMultiLine chart API when table endpoint fails
    try {
      const chart = await cloudClient.getDayChart(serial, dateStr, customCookie);
      const arr = Array.isArray(chart?.data) ? chart.data : [];
      if (arr.length) return { points: arr.map((p) => cloudChartPointToPoint(p, tzOffsetMinutes)).filter(Boolean), fromCache: false, rawRows: [] };
    } catch { /* handled below */ }
    if (cached?.value) {
      return { points: cached.value.map((r) => cloudTableRowToPoint(r, tzOffsetMinutes)).filter(Boolean), fromCache: true, stale: true, rawRows: cached.value };
    }
    throw tableErr;
  }
}
