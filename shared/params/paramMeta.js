/**
 * Registry of 90 telemetry parameters for the Logs inspector: 22 pinned primary + 68 additional.
 * Groups mirror the Stitch Flux mockup sections (plus extended registers below).
 */
export const GROUP_LABELS = {
  power: 'POWER & BUS',
  battery: 'BATTERY & BMS',
  grid: 'GRID & PV INPUT',
  thermal: 'THERMAL & ENERGY',
  diag: 'DIAGNOSTICS & BMS FLAGS',
  device: 'DEVICE',
};

const SPEC = [
  // group, unit, decimals, rows: [key, label, pinned]
  ['power', 'W', 0, [
    ['pLoad', 'P_LOAD', true], ['pDisCharge', 'P_DISCHARGE', true], ['pCharge', 'P_CHARGE', true],
    ['ppv', 'P_PV', true], ['vBus1', 'V_BUS', true, 'V', 1], ['pinv', 'P_INV', true],
    ['vBus2', 'V_BUS2', false, 'V', 1], ['prec', 'P_REC', false], ['qac', 'Q_AC', false, 'var', 0],
    ['seps', 'S_EPS', false, 'VA', 0], ['pToGrid', 'P_TO_GRID', false], ['pToUser', 'P_TO_USER', false],
    ['peps', 'P_EPS', false],
  ]],
  ['battery', '', 0, [
    ['soc', 'SOC', true, '%', 0], ['vBat', 'V_BAT', true, 'V', 1], ['bmsBatCurrent', 'I_BAT', true, 'A', 1],
    ['tBat', 'T_BAT', true, '°C', 0], ['status', 'STATUS', true, '', null], ['statusText', 'STATUSTEXT', true, '', null],
    ['maxChgCurr', 'MAX_CHG_CURR', false, 'A', 1], ['maxDischgCurr', 'MAX_DISCHG_CURR', false, 'A', 1],
    ['chargeVoltRef', 'CHG_VOLT_REF', false, 'V', 1], ['dischgCutVolt', 'DISCHG_CUT_VOLT', false, 'V', 1],
    ['battInternalVolt', 'BAT_INT_VOLT', false, 'V', 1], ['invBatVoltSample', 'INV_BAT_VOLT', false, 'V', 1],
    ['bmsCycleCnt', 'BMS_CYCLE_CNT', false, '', 0],
  ]],
  ['grid', 'V', 1, [
    ['vepsr', 'V_EPS', true, 'V', 1], ['feps', 'F_EPS', true, 'Hz', 1], ['vacr', 'V_GRID_R', true, 'V', 1],
    ['fac', 'F_GRID', true, 'Hz', 2], ['vpv1', 'V_PV1', true, 'V', 1], ['vpv2', 'V_PV2', true, 'V', 1],
    ['vacs', 'V_GRID_S', false, 'V', 1], ['vact', 'V_GRID_T', false, 'V', 1],
    ['vepss', 'V_EPS_S', false, 'V', 1], ['vepst', 'V_EPS_T', false, 'V', 1],
    ['ppv1', 'P_PV1', false, 'W', 0], ['ppv2', 'P_PV2', false, 'W', 0],
    ['ppv3', 'P_PV3', false, 'W', 0], ['vpv3', 'V_PV3', false, 'V', 1],
  ]],
  ['thermal', 'kWh', 2, [
    ['tinner', 'T_INNER', true, '°C', 1], ['tradiator2', 'T_RAD2', true, '°C', 1],
    ['eEpsDay', 'E_LOAD_DAY', true, 'kWh', 2], ['eDisChgDay', 'E_DISCH_DAY', true, 'kWh', 2],
    ['tradiator1', 'T_RAD1', false, '°C', 1], ['tradiator3', 'T_RAD3', false, '°C', 1],
    ['ePvDay', 'E_PV_DAY', false, 'kWh', 1], ['ePv1Day', 'E_PV1_DAY', false, 'kWh', 1],
    ['eChgDay', 'E_CHG_DAY', false, 'kWh', 2], ['ePv2Day', 'E_PV2_DAY', false, 'kWh', 1],
    ['ePv3Day', 'E_PV3_DAY', false, 'kWh', 1], ['ePv1All', 'E_PV1_ALL', false, 'kWh', 1],
    ['ePv2All', 'E_PV2_ALL', false, 'kWh', 1], ['ePv3All', 'E_PV3_ALL', false, 'kWh', 1],
    ['eInvDay', 'E_INV_DAY', false, 'kWh', 2], ['eToGridAll', 'E_TO_GRID_ALL', false, 'kWh', 1],
    ['eRecDay', 'E_REC_DAY', false, 'kWh', 2], ['eToGridDay', 'E_TO_GRID_DAY', false, 'kWh', 2],
    ['eChgAll', 'E_CHG_ALL', false, 'kWh', 1], ['eDisChgAll', 'E_DISCHG_ALL', false, 'kWh', 1],
    ['ePvAll', 'E_PV_ALL', false, 'kWh', 1], ['eInvAll', 'E_INV_ALL', false, 'kWh', 1],
    ['eEpsAll', 'E_EPS_ALL', false, 'kWh', 1], ['eToUserAll', 'E_TO_USER_ALL', false, 'kWh', 1],
  ]],
  ['diag', '', null, [
    ['faultCode', 'FAULT_CODE', false], ['warningCode', 'WARN_CODE', false], ['pf', 'POWER_FACTOR', false],
    ['batStatus0', 'BAT_STATUS0', false], ['batStatus1', 'BAT_STATUS1', false], ['batStatus2', 'BAT_STATUS2', false],
    ['batStatus3', 'BAT_STATUS3', false], ['batStatus4', 'BAT_STATUS4', false], ['batStatus5', 'BAT_STATUS5', false],
    ['batStatus6', 'BAT_STATUS6', false], ['batStatus7', 'BAT_STATUS7', false], ['batStatus8', 'BAT_STATUS8', false],
    ['batStatus9', 'BAT_STATUS9', false], ['batStatusInv', 'BAT_STATUS_INV', false],
    ['bmsEvent1', 'BMS_EVENT1', false], ['bmsEvent2', 'BMS_EVENT2', false],
    ['bmsMaxCellVolt', 'BMS_MAX_CELL_V', false, 'V', 3], ['bmsMinCellVolt', 'BMS_MIN_CELL_V', false, 'V', 3],
    ['bmsMaxCellTemp', 'BMS_MAX_CELL_T', false, '°C', 0], ['bmsMinCellTemp', 'BMS_MIN_CELL_T', false, '°C', 0],
    ['bmsFwUpdateState', 'BMS_FW_STATE', false], ['internalFault', 'INTERNAL_FAULT', false],
    ['batParallelNum', 'BAT_PARALLEL', false, '', 0], ['runningTime', 'RUN_TIME_H', false, 'h', 0],
  ]],
  ['device', '', null, [
    ['serialNum', 'SERIALNUM', false], ['time', 'TIME', false],
  ]],
];

export const PARAM_META = SPEC.flatMap(([group, defUnit, defDec, items]) =>
  items.map(([key, label, pinned, unit, decimals]) => ({
    key,
    group,
    label,
    pinned: Boolean(pinned),
    unit: unit !== undefined ? unit : defUnit,
    decimals: decimals !== undefined ? decimals : defDec,
  }))
);

export const PARAM_BY_KEY = new Map(PARAM_META.map((p) => [p.key, p]));
export const PINNED_COUNT = PARAM_META.filter((p) => p.pinned).length;

export function formatParamValue(meta, row) {
  if (!row) return '—';
  const raw = row[meta.key];
  if (raw === undefined || raw === null || raw === '') return '—';
  if (meta.key === 'soc' && typeof raw === 'string') return raw;
  if (meta.decimals === null || meta.unit === '') return String(raw);
  const n = parseFloat(String(raw).replace('%', ''));
  if (!Number.isFinite(n)) return String(raw);
  const sep = !meta.unit ? '' : (meta.unit === '%' ? '' : ' ');
  return `${n.toFixed(meta.decimals)}${meta.unit ? `${sep}${meta.unit}` : ''}`;
}

/** Search strictly by parameter name (label or key, case-insensitive, separators ignored). */
export function searchParamMeta(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return PARAM_META;
  const compactQ = q.replace(/[_\s-]/g, '');
  return PARAM_META.filter((p) =>
    p.label.toLowerCase().includes(q)
    || p.key.toLowerCase().includes(q)
    || p.label.toLowerCase().replace(/[_\s-]/g, '').includes(compactQ)
    || p.key.toLowerCase().replace(/[_\s-]/g, '').includes(compactQ));
}
