import { BMS_CUTOFF_SOC, DEFAULT_PACK_CAPACITY_AH, usableKwhAtSoc } from '../constants.js';
import { resolveInverterMode, hexStatus } from '../statusCodes.js';

const num = (v, fallback = 0) => {
  const n = parseFloat(String(v ?? '').replace('%', '').replace(',', '.'));
  return Number.isFinite(n) ? n : fallback;
};

export function parseSoc(raw) {
  return Math.max(0, Math.min(100, num(raw, 0)));
}

/**
 * Normalizes a Luxpower dayMultiLine chart point or SQLite sample point.
 * Chart convention: gridPower < 0 means import; batteryDischarging > 0 discharge, < 0 charge.
 */
export function parseInverterPoint(point) {
  if (!point) return null;
  const solarPv = Math.max(0, num(point.solarPv));
  const rawGrid = num(point.gridPower);
  const gridImport = point.gridImport !== undefined ? Math.max(0, num(point.gridImport)) : Math.max(0, -rawGrid);
  const gridExport = point.gridExport !== undefined ? Math.max(0, num(point.gridExport)) : Math.max(0, rawGrid);
  const rawBatt = num(point.batteryDischarging);
  const batteryDischarge = point.batteryDischarge !== undefined
    ? Math.max(0, num(point.batteryDischarge))
    : Math.max(0, rawBatt);
  const batteryCharge = point.batteryCharge !== undefined
    ? Math.max(0, num(point.batteryCharge))
    : Math.max(0, -rawBatt);
  const consumption = Math.max(0, num(point.consumption));
  const inverterLoss = Math.max(0, Math.round(gridImport + solarPv + batteryDischarge - consumption - batteryCharge));
  return {
    time: point.time,
    ts: point.ts,
    solarPv,
    gridImport,
    gridExport,
    batteryDischarge,
    batteryCharge,
    batteryPowerNet: batteryDischarge - batteryCharge,
    consumption,
    inverterLoss,
    soc: parseSoc(point.soc),
  };
}

/**
 * Power balance on the live Overview hero (PV optional; zero when panels absent).
 * Check with mockup numbers: gridIn=392, batDis=22 -> totalIn=414; home=354 -> loss=60, eff=354/414=85.5%.
 */
export function computeLiveBalance(live = {}) {
  const capacityAh = num(live.batCapacity, DEFAULT_PACK_CAPACITY_AH);
  const soc = parseSoc(live.soc);
  const isGridOnline = live.isGridOnline !== undefined
    ? Boolean(live.isGridOnline)
    : num(live.vacr) > 50;
  const vacRaw = num(live.vacr);
  const facRaw = num(live.fac);
  const gridVoltageV = !isGridOnline ? 0 : (vacRaw > 500 ? vacRaw / 10 : vacRaw);
  const gridFreqHz = !isGridOnline ? 0 : (facRaw > 1000 ? facRaw / 100 : facRaw);
  const batDischargeW = Math.max(0, num(live.pDisCharge));
  const batChargeW = Math.max(0, num(live.pCharge));
  const pvW = Math.max(0, num(live.ppv));
  const gridImportW = Math.max(0, num(live.pToUser ?? live.gridImport));
  const gridExportW = Math.max(0, num(live.pToGrid));
  const homeW = Math.max(0, num(live.consumptionPower ?? live.peps ?? live.pLoad));

  const totalSupplyInW = isGridOnline ? gridImportW + pvW + batDischargeW : pvW + batDischargeW;
  const totalUsefulOutW = homeW + batChargeW;
  const lossW = Math.max(0, Math.round(totalSupplyInW - totalUsefulOutW));
  const denomW = homeW + lossW;
  const efficiencyPct = denomW >= 30 ? Math.round((homeW / denomW) * 1000) / 10 : null;
  const totalGridOrPvInputW = isGridOnline ? Math.round(gridImportW + pvW) : Math.round(pvW);

  const vBatRaw = num(live.vBat);
  const vBatV = live.vBatUnit === 'V' || (vBatRaw > 20 && vBatRaw < 65) ? vBatRaw : vBatRaw / 10;
  const currentRaw = live.iBat !== undefined ? num(live.iBat) : num(live.bmsBatCurrent) / (Math.abs(num(live.bmsBatCurrent)) > 100 ? 100 : 10);
  const tempC = Math.round(num(live.tinner, 0));
  const mode = resolveInverterMode({ isGridOnline, faultCode: live.faultCode, pCharge: batChargeW, pDisCharge: batDischargeW, loadW: homeW });
  const isCharging = batChargeW > 20 && batChargeW >= batDischargeW;
  const isDischarging = batDischargeW > 20 && batDischargeW > batChargeW;

  return {
    soc,
    usableKwh: Math.round(usableKwhAtSoc(soc, capacityAh, BMS_CUTOFF_SOC) * 100) / 100,
    capacityKwh: Math.round((capacityAh * 48 / 1000) * 100) / 100,
    isGridOnline,
    gridVoltageV: Math.round(gridVoltageV * 10) / 10,
    gridFreqHz: Math.round(gridFreqHz * 100) / 100,
    homeW: Math.round(homeW),
    pvW: Math.round(pvW),
    gridImportW: Math.round(gridImportW),
    gridExportW: Math.round(gridExportW),
    totalInputW: totalGridOrPvInputW,
    energyBalanceW: Math.round(homeW + lossW),
    batChargeW: Math.round(batChargeW),
    batDischargeW: Math.round(batDischargeW),
    batBalanceW: Math.round(batChargeW - batDischargeW),
    lossW,
    efficiencyPct,
    vBatV: Math.round(vBatV * 10) / 10,
    iBatA: Math.round(currentRaw * 10) / 10,
    tempC,
    batteryState: isCharging ? 'charging' : isDischarging ? 'discharging' : 'idle',
    modeKey: mode.key,
    statusText: mode.statusText,
    statusHex: hexStatus(live.status),
    pillLabel: mode.pillLabel,
    colorToken: mode.colorToken,
  };
}
