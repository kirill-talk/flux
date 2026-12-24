const pad = (n) => String(n).padStart(2, '0');

/** Device/inverter local time breakdown using a fixed timezone offset in minutes. */
export function getTimeInfo(timezoneOffsetMinutes = 120, nowMs = Date.now()) {
  const d = new Date(nowMs + timezoneOffsetMinutes * 60 * 1000);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const dateStr = `${year}-${pad(month)}-${pad(day)}`;
  const timeOnly = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  return {
    dateStr,
    timeStr: `${dateStr} ${timeOnly}`,
    timeOnly,
    slashDate: `${year}/${pad(month)}/${pad(day)}`,
    ts: nowMs,
  };
}

/** Parses "YYYY-MM-DD HH:mm:ss" as wall-clock time in timezoneOffsetMinutes -> epoch ms UTC. */
export function parseLocalTimeToTs(timeStr, timezoneOffsetMinutes = 120) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(timeStr || '').trim());
  if (!m) return NaN;
  const [, y, mo, d, h, mi, s] = m;
  return Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s || 0)) - timezoneOffsetMinutes * 60 * 1000;
}

export function hourInOffset(tsMs, timezoneOffsetMinutes = 120) {
  return new Date(tsMs + timezoneOffsetMinutes * 60 * 1000).getUTCHours();
}
