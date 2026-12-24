/**
 * Canonical inverter mode resolution shared by dongle, cloud and UI.
 * battery balance convention: negative batBalanceW means battery supplies power (discharge).
 */
export function hexStatus(status) {
  if (typeof status === 'string' && status.startsWith('0x')) return status.toUpperCase().replace('0X', '0x');
  const n = Number(status);
  if (!Number.isFinite(n)) return '0x00';
  return `0x${n.toString(16).toUpperCase().padStart(2, '0')}`;
}

export function resolveInverterMode(input = {}) {
  const isGridOnline = Boolean(input.isGridOnline);
  const faultCode = Number(input.faultCode) || 0;
  const pCharge = Number(input.pCharge) || 0;
  const pDisCharge = Number(input.pDisCharge) || 0;
  const loadW = Number(input.loadW ?? input.peps) || 0;

  if (faultCode > 0) {
    return { key: 'fault', statusText: 'Fault', pillLabel: 'FAULT', colorToken: 'coral' };
  }
  if (!isGridOnline) {
    if (pDisCharge > 10 || loadW > 5) {
      return { key: 'eps', statusText: 'Battery EPS', pillLabel: 'EPS MODE', colorToken: 'champagne' };
    }
    return { key: 'grid_off', statusText: 'Grid Off', pillLabel: 'EPS MODE', colorToken: 'muted' };
  }
  if (pCharge > 50) {
    return { key: 'charging', statusText: 'Battery Grid on', pillLabel: 'GRID CHARGING', colorToken: 'sage' };
  }
  if (pDisCharge > 10 && loadW > 5) {
    return { key: 'bypass_assist', statusText: 'Grid on', pillLabel: 'BYPASS MODE', colorToken: 'ice' };
  }
  return { key: 'bypass', statusText: 'Grid on', pillLabel: 'BYPASS MODE', colorToken: 'ice' };
}
