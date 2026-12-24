import { BMS_CUTOFF_SOC, DEFAULT_PACK_CAPACITY_AH, packKwhFromAh } from '../constants.js';

/**
 * LiFePO4 2-stage charge model: bulk (<85% SOC) then absorption (>=85% SOC).
 */
export function calculateTimeToFullCharge(currentSoc, currentChargePower, totalCapacityWh = 7200) {
  const soc = parseFloat(String(currentSoc ?? '').replace('%', '')) || 0;
  const pChg = Number(currentChargePower) || 0;
  if (soc >= 100 || pChg < 50) return null;

  const targetBulkSoc = 85;
  let seconds = 0;
  if (soc < targetBulkSoc) {
    const effBulk = Math.max(1000, pChg);
    seconds += (((targetBulkSoc - soc) / 100) * totalCapacityWh / effBulk) * 3600;
    const effAbsorb = Math.min(1000, Math.max(500, effBulk * 0.66));
    seconds += (((15 / 100) * totalCapacityWh) / effAbsorb) * 3600;
  } else {
    seconds += (((Math.max(0, 100 - soc) / 100) * totalCapacityWh) / Math.max(300, pChg)) * 3600;
  }
  return seconds > 0 ? Math.round(seconds) : null;
}

/**
 * Remaining battery runtime above cutoff when on battery.
 */
export function estimateBatteryRuntimeSec({ soc, avgDischargeW, streakSec = 0, startSoc = null, capacityAh = DEFAULT_PACK_CAPACITY_AH }) {
  const rawSoc = Number(soc) || 0;
  const usableSoc = Math.max(0, rawSoc - BMS_CUTOFF_SOC);
  if (usableSoc <= 0) return 0;
  const elapsedH = Math.max(0, streakSec / 3600);
  const socDrop = startSoc !== null ? Math.max(0, Number(startSoc) - rawSoc) : 0;

  if (elapsedH > 0.2 && socDrop > 1) {
    return Math.round((usableSoc / (socDrop / elapsedH)) * 3600);
  }
  const capWh = packKwhFromAh(capacityAh) * 1000;
  const avgW = Math.max(0, Number(avgDischargeW) || 0);
  if (avgW < 15) return null;
  const remainingWh = (usableSoc / 100) * capWh;
  return Math.round((remainingWh / avgW) * 3600);
}

export function formatDurationHuman(seconds, isEn = true, includeSeconds = true) {
  if (!seconds || seconds <= 0) {
    return includeSeconds ? '00:00:00' : `0${isEn ? 'h' : 'г'} 00${isEn ? 'm' : 'хв'}`;
  }
  const s = Math.floor(seconds);
  const pad = (n) => String(n).padStart(2, '0');
  if (includeSeconds) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${pad(h)}:${pad(m)}:${pad(sec)}`;
  }
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}${isEn ? 'h' : 'г'} ${String(m).padStart(2, '0')}${isEn ? 'm' : 'хв'}`;
  return `${m}${isEn ? 'm' : 'хв'}`;
}

export function formatCompactKwhDuration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h >= 1) return `~${h}h ${String(m).padStart(2, '0')}m`;
  return `~${Math.max(1, m)}m`;
}
