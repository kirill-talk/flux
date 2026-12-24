import React, { useId } from 'react';
import { timeHM } from '../../../shared/utils/format.js';

const GAP_MS = 25 * 60 * 1000; // break line when grid/offline gap exceeds 25 minutes

function minOfDay(timeStr) {
  const str = String(timeStr || '');
  const t = str.includes(' ') ? str.split(' ')[1] : str;
  const [h, m] = t.split(':').map(Number);
  return Number.isFinite(h) ? h * 60 + (m || 0) : null;
}

function labelFromMinutes(m) {
  const hh = Math.floor(m / 60) % 24;
  return `${String(hh).padStart(2, '0')}:00`;
}

export default function GridVoltageChart({ series = [], stats = {}, loading = false }) {
  const uid = useId().replace(/:/g, '');
  const W = 1200, H = 270;
  const padL = 10, padR = 46, padT = 26, padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const minV = stats.minV ?? 208;
  const maxV = stats.maxV ?? 234;
  const yMin = Math.min(200, Math.floor(minV / 10) * 10);
  const yMax = Math.max(240, Math.ceil(maxV / 10) * 10);
  const nominal = stats.nominalV || 230;
  const yTicks = [];
  for (let v = yMax; v >= yMin; v -= 10) yTicks.push(v);

  // Uniform time axis in minutes-of-day (based on device local timestamps)
  const valid = series.filter((p) => Number.isFinite(p.v) && minOfDay(p.time) !== null);
  const mVals = valid.map((p) => minOfDay(p.time));
  const minM = mVals.length ? Math.min(...mVals) : 0;
  const maxM = mVals.length ? Math.max(...mVals) : 1440;
  const t0 = Math.max(0, Math.floor(minM / 120) * 120);
  const t1 = Math.min(1440, Math.max(t0 + 120, Math.ceil(maxM / 120) * 120));

  const pts = valid.map((p) => {
    const m = minOfDay(p.time);
    const x = padL + ((m - t0) / (t1 - t0)) * plotW;
    const y = padT + ((yMax - p.v) / (yMax - yMin)) * plotH;
    return { x, y, v: p.v, time: p.time, ts: p.ts };
  });

  // Split into contiguous runs so offline gaps are NOT bridged by a straight line
  const runs = [];
  for (const p of pts) {
    const cur = runs[runs.length - 1];
    if (!cur || (Number.isFinite(p.ts) && Number.isFinite(cur[cur.length - 1].ts) && p.ts - cur[cur.length - 1].ts > GAP_MS)) {
      runs.push([p]);
    } else {
      cur.push(p);
    }
  }

  const yAt = (v) => padT + ((yMax - v) / (yMax - yMin)) * plotH;
  let minPt = null;
  for (const p of pts) if (!minPt || p.v < minPt.v) minPt = p;

  const labels = [];
  for (let m = t0; m <= t1; m += 120) labels.push({ x: padL + ((m - t0) / (t1 - t0)) * plotW, text: labelFromMinutes(m) });

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-1">
        <span className="micro-label text-[9.5px] lg:text-[10.5px]">Grid Voltage Telemetry</span>
        <span className="text-[10px] lg:text-[11px] font-mono text-on-variant tabular whitespace-nowrap text-right ml-2">Scale {yMin}–{yMax} V · Nom {nominal} V</span>
      </div>
      {loading ? (
        <div className="h-[200px] lg:h-[245px] w-full rounded-xl bg-white/[0.04] animate-pulse flex items-center justify-center text-[11px] font-mono text-on-variant">Loading voltage series…</div>
      ) : pts.length < 2 ? (
        <div className="h-[200px] flex items-center justify-center text-xs font-mono text-on-variant border-b border-white/10">No on-grid voltage samples in selected period</div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block">
          <defs>
            <linearGradient id={`gfill-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7BB8D4" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#7BB8D4" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          {yTicks.filter((t) => t !== nominal).map((t) => (
            <line key={t} x1={padL} x2={W - padR} y1={yAt(t)} y2={yAt(t)} stroke="rgba(255,255,255,0.045)" strokeDasharray="3 5" />
          ))}
          <line x1={padL} x2={W - padR} y1={yAt(nominal)} y2={yAt(nominal)} stroke="rgba(255,255,255,0.16)" strokeDasharray="4 4" />

          {runs.map((run, idx) => {
            if (run.length < 2) return <circle key={`r${idx}`} cx={run[0].x} cy={run[0].y} r="2.2" fill="#7BB8D4" />;
            const line = run.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
            const area = `${run[0].x.toFixed(1)},${padT + plotH} ${line} ${run[run.length - 1].x.toFixed(1)},${padT + plotH}`;
            return (
              <g key={`r${idx}`}>
                <polygon points={area} fill={`url(#gfill-${uid})`} />
                <polyline points={line} fill="none" stroke="#7BB8D4" strokeWidth="1.8" strokeLinejoin="round" />
              </g>
            );
          })}

          {minPt && (
            <g>
              <line x1={minPt.x} x2={minPt.x} y1={minPt.y} y2={padT + plotH} stroke="rgba(124,184,212,0.18)" />
              <circle cx={minPt.x} cy={minPt.y} r="7" fill="#7BB8D4" opacity="0.22" />
              <circle cx={minPt.x} cy={minPt.y} r="3" fill="#EAF6FF" stroke="#7BB8D4" strokeWidth="1.5" />
              <text x={Math.min(W - padR - 90, Math.max(padL + 40, minPt.x + 6))} y={Math.min(padT + plotH - 6, minPt.y + 22)} fontSize="10.5" fill="#E2F2FF" fontFamily="monospace">
                {minPt.v.toFixed(0)} V · {timeHM(minPt.time)}
              </text>
            </g>
          )}

          {yTicks.map((t) => (
            <text key={t} x={W - padR + 8} y={yAt(t) + 3} fontSize="10" fill="#8F99A6" fontFamily="monospace">{t}V</text>
          ))}
          {labels.map((l, i) => (
            <text key={i} x={l.x} y={H - 8} textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'} fontSize="10" fill="#8F99A6" fontFamily="monospace">{l.text}</text>
          ))}
        </svg>
      )}
    </div>
  );
}
