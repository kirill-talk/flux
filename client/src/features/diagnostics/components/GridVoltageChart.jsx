import React, { useId } from 'react';
import { timeHM } from '../../../shared/utils/format.js';

export default function GridVoltageChart({ series = [], stats = {} }) {
  const uid = useId().replace(/:/g, '');
  const W = 1200, H = 270;
  const padL = 10, padR = 46, padT = 26, padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const minV = stats.minV ?? 208;
  const maxV = stats.maxV ?? 234;
  const yMin = Math.min(210, Math.floor(minV - 6));
  const yMax = Math.max(240, Math.ceil(maxV + 4));
  const nominal = stats.nominalV || 230;

  const pts = series.map((p, i) => {
    const x = padL + (series.length > 1 ? (i / (series.length - 1)) * plotW : plotW / 2);
    const y = padT + ((yMax - p.v) / (yMax - yMin)) * plotH;
    return { x, y, v: p.v, time: p.time, ts: p.ts };
  });
  const yAt = (v) => padT + ((yMax - v) / (yMax - yMin)) * plotH;
  const line = pts.map((p) => `${p.x},${p.y}`).join(' ');
  const area = pts.length ? `${pts[0].x},${padT + plotH} ${line} ${pts[pts.length - 1].x},${padT + plotH}` : '';

  // Find minimum point coordinate
  let minPt = null;
  for (const p of pts) if (!minPt || p.v < minPt.v) minPt = p;

  const ticks = [yMax, Math.round((yMax + nominal) / 2), nominal, yMin];
  const labels = [0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => {
    const idx = Math.min(pts.length - 1, Math.max(0, Math.round(f * (pts.length - 1))));
    return { x: padL + f * plotW, text: pts[idx] ? timeHM(pts[idx].time) : '' };
  });

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-1">
        <span className="micro-label text-[9.5px] lg:text-[10.5px]">Grid Voltage Telemetry</span>
        <span className="text-[10px] lg:text-[11px] font-mono text-on-variant tabular whitespace-nowrap text-right ml-2">Scale {yMin}–{yMax} V · Nom {nominal} V</span>
      </div>
      {pts.length < 2 ? (
        <div className="h-[200px] flex items-center justify-center text-xs font-mono text-on-variant border-b border-white/10">No on-grid voltage samples in selected period</div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block">
          <defs>
            <linearGradient id={`gfill-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7BB8D4" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#7BB8D4" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          <line x1={padL} x2={W - padR} y1={yAt(nominal)} y2={yAt(nominal)} stroke="rgba(255,255,255,0.16)" strokeDasharray="4 4" />
          <polygon points={area} fill={`url(#gfill-${uid})`} />
          <polyline points={line} fill="none" stroke="#7BB8D4" strokeWidth="1.8" strokeLinejoin="round" />

          {minPt && (
            <g>
              <line x1={minPt.x} x2={minPt.x} y1={minPt.y} y2={padT + plotH} stroke="rgba(124,184,212,0.18)" />
              <circle cx={minPt.x} cy={minPt.y} r="7" fill="#7BB8D4" opacity="0.22" />
              <circle cx={minPt.x} cy={minPt.y} r="3" fill="#EAF6FF" stroke="#7BB8D4" strokeWidth="1.5" />
              <text x={Math.min(W - padR - 60, Math.max(padL + 40, minPt.x + 6))} y={Math.min(padT + plotH - 6, minPt.y + 22)} fontSize="10.5" fill="#E2F2FF" fontFamily="monospace">
                {minPt.v.toFixed(0)} V · {timeHM(minPt.time)}
              </text>
            </g>
          )}

          {ticks.map((t, i) => (
            <text key={i} x={W - padR + 8} y={yAt(t) + 3} fontSize="10" fill="#8F99A6" fontFamily="monospace">{t}V</text>
          ))}
          {labels.map((l, i) => (
            <text key={i} x={l.x} y={H - 8} textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'} fontSize="10" fill="#8F99A6" fontFamily="monospace">{l.text}</text>
          ))}
        </svg>
      )}
    </div>
  );
}
