import React from 'react';

export default function PowerSourceTimeline({ data, rangeDays = 1, t }) {
  const W = 1200, H = 185;
  const padL = 8, padR = 36, padT = 18, padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const curve = data?.socCurve || [];
  const intervals = data?.intervals || [];

  const xForPct = (pct) => padL + (Math.max(0, Math.min(100, pct)) / 100) * plotW;
  const yForSoc = (soc) => padT + ((100 - Math.max(0, Math.min(100, Number(soc) || 0))) / 100) * (plotH - 10);

  const firstTs = curve.length ? curve[0].ts : 0;
  const lastTs = curve.length ? curve[curve.length - 1].ts : firstTs + 1;
  const span = Math.max(3600000, lastTs - firstTs);

  const polyPts = curve.map((p) => {
    const tPart = String(p.time || '').includes(' ') ? String(p.time).split(' ')[1] : String(p.time || '');
    const [hh, mm, ss] = tPart.split(':').map(Number);
    const secOfDay = Number.isFinite(hh) ? hh * 3600 + (mm || 0) * 60 + (ss || 0) : 0;
    const pct = rangeDays > 1 ? ((p.ts - firstTs) / span) * 100 : (secOfDay / 86400) * 100;
    return `${xForPct(pct)},${yForSoc(p.soc)}`;
  }).join(' ');

  const ticks = [0, 3, 6, 9, 12, 15, 18, 21, 24];

  return (
    <div className="w-full">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
        <span className="micro-label">Power Source Timeline</span>
        <div className="flex items-center gap-4 text-[11px] font-mono text-on-variant">
          <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-ice" />On Grid {data?.gridSharePct ?? 0}%</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-champagne" />On Battery {data?.batterySharePct ?? 0}%</span>
          <span><span className="text-on-surface">—</span> SOC %</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block">
        {/* Battery shaded bands */}
        {intervals.filter((iv) => iv.mode === 'battery').map((iv, i) => {
          const x = xForPct(iv.startPct);
          const w = Math.max(0.8, (iv.widthPct / 100) * plotW);
          return <rect key={`b${i}`} x={x} y={padT} width={w} height={plotH - 4} fill="rgba(226,194,133,0.11)" />;
        })}
        {/* Reference lines */}
        <line x1={padL} x2={W - padR} y1={yForSoc(100)} y2={yForSoc(100)} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 4" />
        <line x1={padL} x2={W - padR} y1={yForSoc(50)} y2={yForSoc(50)} stroke="rgba(255,255,255,0.04)" strokeDasharray="3 4" />

        {polyPts && <polyline points={polyPts} fill="none" stroke="#F1F5F9" strokeWidth="1.5" strokeOpacity="0.9" strokeLinejoin="round" />}

        <text x={W - padR + 6} y={yForSoc(100) + 3} fontSize="9.5" fill="#8F99A6" fontFamily="monospace">100%</text>
        <text x={W - padR + 6} y={yForSoc(50) + 3} fontSize="9.5" fill="#8F99A6" fontFamily="monospace">50%</text>

        {/* Bottom source strip: drawn only over tracked intervals — never extends into future */}
        <rect x={padL} y={H - padB + 4} width={plotW} height="4" rx="2" fill="rgba(143,197,232,0.12)" />
        {intervals.filter((iv) => iv.mode === 'grid').map((iv, i) => (
          <rect key={`g${i}`} x={xForPct(iv.startPct)} y={H - padB + 4} width={(iv.widthPct / 100) * plotW} height="4" fill="#8FC5E8" />
        ))}
        {intervals.filter((iv) => iv.mode === 'battery').map((iv, i) => (
          <rect key={`s${i}`} x={xForPct(iv.startPct)} y={H - padB + 4} width={Math.max(1.5, (iv.widthPct / 100) * plotW)} height="4" fill="#E2C285" />
        ))}

        {ticks.map((h) => (
          <text
            key={h}
            x={h === 0 ? padL : h === 24 ? W - padR : xForPct(h * 4)}
            y={H - 8}
            textAnchor={h === 0 ? 'start' : h === 24 ? 'end' : 'middle'}
            fontSize="10" fill="#8F99A6" fontFamily="monospace"
          >
            {h === 24 ? '24:00' : `${String(h).padStart(2, '0')}:00`}
          </text>
        ))}
      </svg>
    </div>
  );
}
