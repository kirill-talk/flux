import { PARAM_META } from '../../shared/params/paramMeta.js';

function escapeCell(value) {
  const s = String(value ?? '');
  if (/[",\n\r;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCsv(rows) {
  const headers = PARAM_META.map((m) => m.label);
  const lines = [headers.map(escapeCell).join(',')];
  for (const row of rows || []) {
    lines.push(PARAM_META.map((m) => {
      const raw = row[m.key];
      if (m.unit && m.decimals !== null && raw !== undefined && raw !== '') {
        const n = parseFloat(String(raw).replace('%', ''));
        if (Number.isFinite(n)) return escapeCell(n.toFixed(m.decimals));
      }
      return escapeCell(raw ?? '');
    }).join(','));
  }
  return '﻿' + lines.join('\r\n');
}
