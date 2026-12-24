import { computeGridQualityStats } from '../../shared/energy/gridQuality.js';

const round1 = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);
const downsample = (arr, max) => (arr.length > max ? arr.filter((_, i) => i % Math.ceil(arr.length / max) === 0) : arr);

/**
 * Diagnostics "Grid" channel = voltage on the inverter OUTPUT (EPS/output vEps, fEps),
 * which is present both on city grid and on battery power (unlike input vacr which is 0 during outages).
 */
export function buildOutputGridSeries(points, { nominalV = 230, underVoltageV = 210 } = {}) {
  const norm = [];
  for (const p of points || []) {
    const v = (Number.isFinite(p.vEps) && p.vEps > 50) ? p.vEps : (p.vEps == null && p.gridVoltageV > 50 ? p.gridVoltageV : 0);
    if (!(v > 50)) continue;
    const f = Number.isFinite(p.fEps) && p.fEps > 30 ? p.fEps : (p.frequency || 0);
    const gridIn = typeof p.isGridOnline === 'boolean' ? p.isGridOnline : (p.vGrid > 50 || p.gridVoltageV > 50);
    norm.push({ ts: p.ts, time: p.time, gridVoltageV: v, frequency: f, gridIn });
  }
  const stats = computeGridQualityStats(norm, { nominalV, underVoltageV });
  const series = downsample(norm, 600).map((p) => ({ ts: p.ts, time: p.time, v: round1(p.gridVoltageV), freq: p.frequency || null, gridIn: p.gridIn }));
  return { stats, series };
}

export function buildBmsChannelSeries(points) {
  const pts = [];
  for (const p of points || []) {
    if (!Number.isFinite(p.soc) || p.soc <= 0) continue;
    let currentA = Number.isFinite(p.iBat) ? p.iBat : null;
    if (currentA === null) {
      const dis = p.batteryDischarge || 0;
      const chg = p.batteryCharge || 0;
      currentA = (dis > 10 || chg > 10) ? Math.round(((chg - dis) / 50) * 10) / 10 : 0;
    }
    pts.push({ ts: p.ts, time: p.time, soc: Math.round(p.soc), currentA: round1(currentA) || 0 });
  }
  return downsample(pts, 500);
}

export function buildThermalChannelSeries(points) {
  const pts = [];
  for (const p of points || []) {
    const tInner = p.tInner ?? (p.row?.tinner !== undefined ? Number(p.row.tinner) : null);
    if (!Number.isFinite(tInner) || tInner <= 0) continue;
    const tBat = p.tBat != null ? p.tBat : (p.row?.tBat != null ? Number(p.row.tBat) : null);
    const r1 = p.r1 != null ? p.r1 : tInner;
    const r2 = p.r2 != null ? p.r2 : tInner;
    pts.push({
      ts: p.ts, time: p.time, tInner: round1(tInner), tBat: tBat ? round1(tBat) : null,
      r1: round1(r1), r2: round1(r2),
    });
  }
  return downsample(pts, 400);
}
