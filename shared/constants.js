export const BMS_CUTOFF_SOC = 15;
export const TARIFF_NIGHT_DEFAULT = 2.16;
export const TARIFF_DAY_DEFAULT = 4.32;
export const DEFAULT_TARIFFS = { day: TARIFF_DAY_DEFAULT, night: TARIFF_NIGHT_DEFAULT };

// 3x Dyness B4850: 48V 50Ah = 2.4 kWh each -> 7.2 kWh nominal (48V * 150Ah).
// Usable above 15% BMS cutoff: 7.2 * 0.85 = 6.12 kWh.
export const DEFAULT_PACK_CAPACITY_AH = 150;
export const NOMINAL_VOLTAGE_CLASS_V = 48;

export function packKwhFromAh(capacityAh = DEFAULT_PACK_CAPACITY_AH) {
  const ah = Number(capacityAh);
  return ah > 0 ? (ah * NOMINAL_VOLTAGE_CLASS_V) / 1000 : (DEFAULT_PACK_CAPACITY_AH * NOMINAL_VOLTAGE_CLASS_V) / 1000;
}

export function maxUsableKwh(capacityAh = DEFAULT_PACK_CAPACITY_AH, cutoffSoc = BMS_CUTOFF_SOC) {
  return packKwhFromAh(capacityAh) * ((100 - cutoffSoc) / 100);
}

export function usableKwhAtSoc(soc, capacityAh = DEFAULT_PACK_CAPACITY_AH, cutoffSoc = BMS_CUTOFF_SOC) {
  const raw = Number(soc);
  const safeSoc = Number.isFinite(raw) ? Math.max(cutoffSoc, Math.min(100, raw)) : cutoffSoc;
  return (maxUsableKwh(capacityAh, cutoffSoc) * (safeSoc - cutoffSoc)) / (100 - cutoffSoc);
}
