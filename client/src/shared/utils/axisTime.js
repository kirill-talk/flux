const pad = (n) => String(n).padStart(2, '0');

/** HH:mm or DD.MM in a fixed device timezone offset (minutes, default UTC+2). */
export function fmtTsTime(ts, tzOffset = 120, withSeconds = false) {
  const d = new Date(ts + tzOffset * 60000);
  const base = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  return withSeconds ? `${base}:${pad(d.getUTCSeconds())}` : base;
}

export function fmtTsDateShort(ts, tzOffset = 120) {
  const d = new Date(ts + tzOffset * 60000);
  return `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}`;
}

export function fmtTsFull(ts, tzOffset = 120) {
  const d = new Date(ts + tzOffset * 60000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/**
 * Adaptive axis ticks: hours for 1D, calendar dates (DD.MM) for 7D/30D/custom multi-day.
 * Returns { pct (0..100), label, edge: 'left'|'right'|null } so labels never collide.
 */
export function buildTimeAxisTicks(domainStart, domainEnd, rangeDays, compact = false, tzOffset = 120) {
  const span = Math.max(60000, domainEnd - domainStart);
  const out = [];
  if (rangeDays <= 1) {
    const localMidnight = domainStart - ((domainStart + tzOffset * 60000) % 86400000);
    const hours = compact ? [0, 6, 12, 18, 24] : [0, 3, 6, 9, 12, 15, 18, 21, 24];
    const isFullDay = span >= 86300000;
    for (const h of hours) {
      const t = localMidnight + h * 3600000;
      if (t < domainStart - 60000 || t > domainEnd + 60000) continue;
      const pct = ((t - domainStart) / span) * 100;
      if (isFullDay || (pct >= 6 && pct <= 88)) {
        out.push({ pct: Math.max(0, Math.min(100, pct)), label: h === 24 ? '24:00' : `${pad(h)}:00`, edge: pct < 2 ? 'left' : pct > 98 ? 'right' : null });
      }
    }
    if (!isFullDay) {
      out.push({ pct: 0, label: fmtTsTime(domainStart, tzOffset), edge: 'left' });
      const endLabel = fmtTsTime(domainEnd, tzOffset);
      if (!out.some((x) => Math.abs(x.pct - 100) < 6)) out.push({ pct: 100, label: endLabel, edge: 'right' });
      else out[out.length - 1].label = endLabel;
    }
    // Sort by position before de-duplicating so the 00:00 start tick is never dropped
    out.sort((a, b) => a.pct - b.pct);
    return out.filter((tk, i) => i === 0 || tk.pct - out[i - 1].pct >= (compact ? 14 : 6));
  }

  if (rangeDays <= 7) {
    const days = Math.max(1, Math.round(span / 86400000));
    const idxs = compact ? [0, 2, 4, days - 1].filter((v, i, a) => v >= 0 && v < days && a.indexOf(v) === i) : Array.from({ length: days }, (_, i) => i);
    for (const k of idxs) {
      out.push({ pct: ((k + 0.5) / days) * 100, label: fmtTsDateShort(domainStart + k * 86400000, tzOffset), edge: null });
    }
    return out;
  }

  const n = compact ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const frac = i / (n - 1);
    const ts = domainStart + frac * (span - 60000);
    out.push({ pct: frac * 100, label: fmtTsDateShort(ts, tzOffset), edge: i === 0 ? 'left' : i === n - 1 ? 'right' : null });
  }
  return out;
}
