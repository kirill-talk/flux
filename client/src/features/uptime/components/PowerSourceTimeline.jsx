import React, { useId } from 'react';

function secOfDayFromTime(timeStr) {
  const str = String(timeStr || '');
  const tPart = str.includes(' ') ? str.split(' ')[1] : str;
  const [hh, mm, ss] = tPart.split(':').map(Number);
  return Number.isFinite(hh) ? hh * 3600 + (mm || 0) * 60 + (ss || 0) : null;
}

/** Smooth monotone-ish cubic path (control points horizontally offset — no overshoot beyond point y's). */
function smoothLinePath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  let d = `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const dx = x2 - x1;
    d += ` C ${(x1 + dx * 0.35).toFixed(1)},${y1.toFixed(1)} ${(x2 - dx * 0.35).toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  return d;
}

export default function PowerSourceTimeline({ data, rangeDays = 1, t }) {
  const uid = useId().replace(/:/g, '');
  const W = 1440, H = 132;
  const padT = 12, padB = 14;
  const plotH = H - padT - padB;

  const curve = data?.socCurve || [];
  const intervals = data?.intervals || [];

  const firstTs = curve.length ? curve[0].ts : 0;
  const lastTs = curve.length ? curve[curve.length - 1].ts : firstTs + 1;
  const span = Math.max(3600000, lastTs - firstTs);

  const coords = curve.map((p) => {
    const sec = secOfDayFromTime(p.time);
    const pct = rangeDays > 1
      ? ((p.ts - firstTs) / span) * 100
      : ((sec !== null ? sec : 0) / 86400) * 100;
    const x = (Math.max(0, Math.min(100, pct)) / 100) * (W - 14);
    const y = padT + ((100 - Math.max(0, Math.min(100, Number(p.soc) || 0))) / 100) * plotH;
    return [x, y];
  });

  const pathD = smoothLinePath(coords);
  const y50 = padT + 0.5 * plotH;
  const hours = [0, 3, 6, 9, 12, 15, 18, 21, 24];

  return (
    <div className="w-full">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
        <span className="micro-label">{t('uptime.timeline')}</span>
        <div className="flex items-center flex-wrap gap-3 text-[11.5px] lg:text-[12px] font-label text-on-variant tabular">
          <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-ice" />{t('uptime.onGrid')} {data?.gridSharePct ?? 0}%</span>
          <span className="text-on-surface/25">·</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-champagne" />{t('uptime.onBattery')} {data?.batterySharePct ?? 0}%</span>
          <span className="text-on-surface/25">·</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-[1.5px] rounded-full bg-[#F1F5F9]" />SOC %</span>
        </div>
      </div>

      {/* Upper layer: SOC curve over seamless gradient outage glows */}
      <div className="flex w-full h-[clamp(110px,12vw,140px)]">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="flex-1 min-w-0 h-full block"
          aria-label="SOC curve"
        >
          <defs>
            <linearGradient id={`outage-glow-${uid}`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#E2C285" stopOpacity="0.12" />
              <stop offset="55%" stopColor="#E2C285" stopOpacity="0.045" />
              <stop offset="100%" stopColor="#E2C285" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {intervals.filter((iv) => iv.mode === 'battery' && iv.widthPct > 0).map((iv, i) => (
            <rect
              key={`b${i}`}
              x={(iv.startPct / 100) * W}
              y={0}
              width={Math.max(1, (iv.widthPct / 100) * W)}
              height={H}
              fill={`url(#outage-glow-${uid})`}
            />
          ))}

          <line x1={0} x2={W} y1={padT} y2={padT} stroke="rgba(241,245,249,0.06)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <line x1={0} x2={W} y1={y50} y2={y50} stroke="rgba(241,245,249,0.05)" strokeWidth="1" vectorEffect="non-scaling-stroke" />

          {pathD && (
            <path d={pathD} fill="none" stroke="#F1F5F9" strokeWidth="1.5" strokeOpacity="0.9" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          )}
        </svg>
        <div className="relative w-9 shrink-0 h-full pointer-events-none">
          <span className="absolute right-0 font-label text-[10px] text-[#F1F5F9]/50 tabular" style={{ top: `${(padT / H) * 100}%`, transform: 'translateY(-50%)' }}>100%</span>
          <span className="absolute right-0 font-label text-[10px] text-[#F1F5F9]/50 tabular" style={{ top: `${(y50 / H) * 100}%`, transform: 'translateY(-50%)' }}>50%</span>
        </div>
      </div>

      {/* Directly anchored underneath (0px gap): sleek 5px recessed 24-hour ribbon */}
      <div className="w-full flex">
        <div className="flex-1 h-[5px] rounded-[2px] bg-white/[0.05] overflow-hidden">
          <svg viewBox="0 0 1440 5" preserveAspectRatio="none" className="w-full h-full block" aria-hidden="true">
            {intervals.filter((iv) => iv.widthPct > 0).map((iv, i) => (
              <rect
                key={`r${i}`}
                x={(iv.startPct / 100) * 1440}
                y={0}
                width={Math.max(0.6, (iv.widthPct / 100) * 1440 - 0.6)}
                height={5}
                fill={iv.mode === 'battery' ? '#E2C285' : '#7BB8D4'}
              />
            ))}
          </svg>
        </div>
        <div className="w-9 shrink-0" />
      </div>

      {/* Clean monospace time labels — 9 on desktop, 5 on mobile so labels never collide */}
      <div className="w-full flex pr-9 font-label text-[11px] text-on-variant/75 tabular mt-2">
        {hours.map((h) => (
          <span
            key={h}
            className={`${h % 6 !== 0 && h !== 24 ? 'hidden sm:inline' : 'inline'} ${h === 24 ? 'ml-auto' : ''}`}
          >
            {h === 24 ? '24:00' : `${String(h).padStart(2, '0')}:00`}
          </span>
        ))}
      </div>
    </div>
  );
}
