const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_UK = ['січ', 'лют', 'бер', 'квіт', 'трав', 'черв', 'лип', 'серп', 'вер', 'жовт', 'лист', 'груд'];

export function fmtInt(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  return Math.round(v).toLocaleString('en-US');
}

export function fmtFixed(n, digits = 1) {
  const v = Number(n);
  return Number.isFinite(v) ? v.toFixed(digits) : '—';
}

export function fmtHMS(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function fmtShortDur(seconds, lang = 'en') {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const hu = lang === 'uk' ? 'г' : 'h';
  const mu = lang === 'uk' ? 'хв' : 'm';
  if (h <= 0) return `${m}${mu}`;
  return `${h}${hu} ${String(m).padStart(2, '0')}${mu}`;
}

export function fmtTildeDur(seconds, lang = 'en') {
  if (seconds === null || seconds === undefined || !Number.isFinite(Number(seconds))) return '—';
  return `~${fmtShortDur(seconds, lang)}`;
}

export function fmtDurationSmart(seconds, lang = 'en') {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const hUnit = lang === 'uk' ? 'г' : 'h';
  const mUnit = lang === 'uk' ? 'хв' : 'm';
  return h > 0 ? `${h}${hUnit} ${String(m).padStart(2, '0')}${mUnit}` : `${m}${mUnit}`;
}

export function fmtClock(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
}

export function fmtDateHuman(dateStr, lang = 'en', short = false) {
  if (!dateStr) return '';
  const [y, m, d] = String(dateStr).split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const month = (lang === 'uk' ? MONTHS_UK : MONTHS_EN)[m - 1];
  return short ? `${d} ${month}` : `${d} ${month} ${y}`;
}

export function timeHM(timeStr) {
  if (!timeStr) return '—';
  const t = String(timeStr).includes(' ') ? String(timeStr).split(' ')[1] : String(timeStr);
  return t.slice(0, 5);
}

export function hhmmFromDate(tsMs) {
  const d = new Date(tsMs);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
