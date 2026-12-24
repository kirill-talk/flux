export function todayLocalStr(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function shiftDate(dateStr, deltaDays) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function getPeriodRange(mode, selectedDate, customRange) {
  if (mode === 'custom' && customRange?.start && customRange?.end) {
    return { from: customRange.start, to: customRange.end };
  }
  if (mode === '7d') return { from: shiftDate(selectedDate, -6), to: selectedDate };
  if (mode === '30d') return { from: shiftDate(selectedDate, -29), to: selectedDate };
  return { from: selectedDate, to: selectedDate };
}
