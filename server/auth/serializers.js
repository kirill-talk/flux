import { computeLiveBalance } from '../../shared/energy/seriesParse.js';
import { estimateBatteryRuntimeSec, calculateTimeToFullCharge } from '../../shared/energy/runtimeEta.js';
import { packKwhFromAh } from '../../shared/constants.js';

/**
 * Public Overview live DTO (allowlist only). Never exposes serial numbers, account info,
 * raw status hex, fault/warning codes, BMS flags, LAN hostnames or internal errors.
 */
export function toPublicLiveSummary(live, { powerSource = null, dailyKwh = null, dailySplit = null, stale = false } = {}) {
  if (!live) return null;
  const b = live.balance || computeLiveBalance(live);
  const safeStatusText = b.modeKey === 'fault' ? 'Fault' : b.statusText;
  const capacityWh = packKwhFromAh(Number(live.batCapacity) || 150) * 1000;

  const runtimeSec = b.batteryState === 'charging'
    ? null
    : estimateBatteryRuntimeSec({
      soc: b.soc,
      avgDischargeW: b.batDischargeW > 20 ? b.batDischargeW : b.homeW,
      capacityAh: live.batCapacity || 150,
    });
  const fullSec = b.batteryState === 'charging'
    ? calculateTimeToFullCharge(b.soc, b.batChargeW, capacityWh)
    : null;

  return {
    soc: b.soc,
    usableKwh: b.usableKwh,
    capacityKwh: b.capacityKwh,
    isGridOnline: b.isGridOnline,
    gridVoltageV: b.gridVoltageV,
    gridFreqHz: b.gridFreqHz,
    homeW: b.homeW,
    pvW: b.pvW,
    vpv1: live.vpv1 || 0,
    vpv2: live.vpv2 || 0,
    gridImportW: b.gridImportW,
    gridExportW: b.gridExportW,
    totalInputW: b.totalInputW,
    energyBalanceW: b.energyBalanceW ?? Math.round(b.homeW + (b.lossW || 0)),
    batChargeW: b.batChargeW,
    batDischargeW: b.batDischargeW,
    batBalanceW: b.batBalanceW,
    lossW: b.lossW,
    efficiencyPct: b.efficiencyPct,
    vBatV: b.vBatV,
    iBatA: b.iBatA,
    tempC: b.tempC,
    batteryState: b.batteryState,
    modeKey: b.modeKey,
    statusText: safeStatusText,
    pillLabel: b.pillLabel,
    colorToken: b.colorToken,
    source: live.source === 'dongle' ? 'dongle' : 'cloud',
    fetchedAt: live.fetchedAt || Date.now(),
    stale: Boolean(stale),
    powerSource,
    dailyKwh,
    dailyGridSec: dailySplit?.gridSec ?? null,
    dailyBatterySec: dailySplit?.batterySec ?? null,
    estimatedRuntimeSec: runtimeSec,
    estimatedFullSec: fullSec,
  };
}

export function toSafeStatusPayload({ sessionView, source, gridOnline, updatedAt, role }) {
  return {
    connected: Boolean(updatedAt),
    source: source || 'cloud',
    dataSource: source || 'cloud',
    gridOnline: Boolean(gridOnline),
    updatedAt: updatedAt ? new Date(updatedAt).toISOString() : null,
    role,
    session: sessionView,
  };
}
