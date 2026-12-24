import { DEFAULT_TARIFFS } from '../constants.js';
import { parseInverterPoint } from './seriesParse.js';
import { hourInOffset } from '../timeInfo.js';

export function isNightTariff(dateObj) {
  const h = dateObj.getHours();
  return h >= 23 || h < 7;
}

function emptyResult() {
  return {
    gridImportKwh: 0, consumptionKwh: 0, batteryChargeKwh: 0, batteryDischargeKwh: 0,
    inverterLossKwh: 0, solarPvKwh: 0, durationHours: 0,
    gridNightKwh: 0, gridDayKwh: 0, costNightUah: 0, costDayUah: 0, costTotalUah: 0,
    inverterLossNightKwh: 0, inverterLossDayKwh: 0, inverterCostTotalUah: 0,
  };
}

function isNormalized(p) {
  return p && p.gridImport !== undefined && p.consumption !== undefined
    && p.batteryDischarge !== undefined && p.batteryCharge !== undefined && p.inverterLoss !== undefined;
}

/** Trapezoidal integration of power series (W) into kWh and UAH day/night cost. */
export function integrateEnergy(points, tariffs = DEFAULT_TARIFFS, timezoneOffsetMinutes = null) {
  if (!Array.isArray(points) || points.length < 2) return emptyResult();
  const norm = points.map((p) => (isNormalized(p) ? p : parseInverterPoint(p))).filter(Boolean);
  if (norm.length < 2) return emptyResult();

  const acc = { ...emptyResult() };
  let totalSec = 0;

  for (let i = 0; i < norm.length - 1; i++) {
    const p1 = norm[i];
    const p2 = norm[i + 1];
    const t1 = p1.ts !== undefined ? Number(p1.ts) : new Date(String(p1.time).replace(/-/g, '/')).getTime();
    const t2 = p2.ts !== undefined ? Number(p2.ts) : new Date(String(p2.time).replace(/-/g, '/')).getTime();
    if (!Number.isFinite(t1) || !Number.isFinite(t2) || t2 <= t1) continue;
    const dtRawSec = (t2 - t1) / 1000;
    const dtSec = dtRawSec > 1800 ? 360 : dtRawSec;
    const dtH = dtSec / 3600;
    totalSec += dtSec;

    const seg = {
      grid: (((p1.gridImport + p2.gridImport) / 2) * dtH) / 1000,
      cons: (((p1.consumption + p2.consumption) / 2) * dtH) / 1000,
      chg: (((p1.batteryCharge + p2.batteryCharge) / 2) * dtH) / 1000,
      dis: (((p1.batteryDischarge + p2.batteryDischarge) / 2) * dtH) / 1000,
      loss: (((p1.inverterLoss + p2.inverterLoss) / 2) * dtH) / 1000,
      pv: (((p1.solarPv + p2.solarPv) / 2) * dtH) / 1000,
    };

    acc.gridImportKwh += seg.grid;
    acc.consumptionKwh += seg.cons;
    acc.batteryChargeKwh += seg.chg;
    acc.batteryDischargeKwh += seg.dis;
    acc.inverterLossKwh += seg.loss;
    acc.solarPvKwh += seg.pv;

    const midTs = t1 + (dtSec * 1000) / 2;
    const night = timezoneOffsetMinutes !== null
      ? (hourInOffset(midTs, timezoneOffsetMinutes) >= 23 || hourInOffset(midTs, timezoneOffsetMinutes) < 7)
      : isNightTariff(new Date(midTs));
    if (night) {
      acc.gridNightKwh += seg.grid;
      acc.inverterLossNightKwh += seg.loss;
    } else {
      acc.gridDayKwh += seg.grid;
      acc.inverterLossDayKwh += seg.loss;
    }
  }

  const costNightUah = acc.gridNightKwh * tariffs.night;
  const costDayUah = acc.gridDayKwh * tariffs.day;
  const round = (v) => Math.round(v * 100) / 100;
  return {
    gridImportKwh: round(acc.gridImportKwh),
    consumptionKwh: round(acc.consumptionKwh),
    batteryChargeKwh: round(acc.batteryChargeKwh),
    batteryDischargeKwh: round(acc.batteryDischargeKwh),
    inverterLossKwh: round(acc.inverterLossKwh),
    solarPvKwh: round(acc.solarPvKwh),
    durationHours: Math.round((totalSec / 3600) * 10) / 10,
    gridNightKwh: round(acc.gridNightKwh),
    gridDayKwh: round(acc.gridDayKwh),
    costNightUah: round(costNightUah),
    costDayUah: round(costDayUah),
    costTotalUah: round(costNightUah + costDayUah),
    inverterLossNightKwh: round(acc.inverterLossNightKwh),
    inverterLossDayKwh: round(acc.inverterLossDayKwh),
    inverterCostTotalUah: round(acc.inverterLossNightKwh * tariffs.night + acc.inverterLossDayKwh * tariffs.day),
  };
}
