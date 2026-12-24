import React, { useId, useMemo } from 'react';
import AxisTicks from '../../../shared/ui/AxisTicks.jsx';
import { buildTimeAxisTicks } from '../../../shared/utils/axisTime.js';
import { useCompactViewport } from '../../../shared/hooks/useMediaQuery.js';

function smoothLinePath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  let d = `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const dx = Math.max(0, x2 - x1);
    d += ` C ${(x1 + dx * 0.35).toFixed(1)},${y1.toFixed(1)} ${(x2 - dx * 0.35).toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  return d;
}

export default function PowerSourceTimeline({ data, rangeDays = 1, t }) {
  const uid = useId().replace(/:/g, '');
  const compact = useCompactViewport();
  const W = 1440, H = 132;
  const padT = 12, padB = 12;
  const plotH = H - padT - padB;

  const curve = data?.socCurve || [];
  const intervals = data?.intervals || [];
  const domainStart = data?.rangeStartTs || curve[0]?.ts || 0;
  const domainEnd = data?.rangeEndTs || (curve.length ? curve[curve.length - 1].ts : domainStart + 86400000);
  const span = Math.max(3600000, domainEnd - domainStart);
  const tzOffset = data?.tzOffsetMinutes || 120;

  const coords = curve.map((p) => {
    const pct = ((p.ts - domainStart) / span) * 100;
    const x = (Math.max(0, Math.min(100, pct)) / 100) * W;
    const y = padT + ((100 - Math.max(0, Math.min(100, Number(p.soc) || 0))) / 100) * plotH;
    return [x, y];
  });

  const pathD = useMemo(() => smoothLinePath(coords), [coords]);
  const y50 = padT + 0.5 * plotH;
  const ticks = buildTimeAxisTicks(domainStart, domainEnd, rangeDays, compact, tzOffset);

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="font-label text-[10px] lg:text-[11px] font-medium uppercase tracking-[0.1em] text-on-variant">{t('uptime.timeline')}</span>
        <div className="flex items-center gap-2.5 sm:gap-3.5 font-label text-[10.5px] sm:text-[12px] text-on-variant tabular whitespace-nowrap">
          <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-ice" />
            <span className="sm:hidden">{t('uptime.grid')}</span><span className="hidden sm:inline">{t('uptime.onGrid')}</span> {data?.gridSharePct ?? 0}%
          </span>
          <span className="text-on-surface/25">·</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-champagne" />
            <span className="sm:hidden">{t('uptime.battery')}</span><span className="hidden sm:inline">{t('uptime.onBattery')}</span> {data?.batterySharePct ?? 0}%
          </span>
          <span className="hidden sm:inline text-on-surface/25">·</span>
          <span className="hidden sm:inline-flex items-center gap-1.5"><span className="w-3 h-[1.5px] rounded-full bg-[#F1F5F9]" />SOC %</span>
        </div>
      </div>

      <div className="flex w-full h-[124px] sm:h-[132px] lg:h-[clamp(132px,12vw,148px)]">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="flex-1 min-w-0 h-full block"
          aria-label="SOC curve"
        >
          <defs>
            <linearGradient id={`outage-glow-${uid}`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#E2C285" stopOpacity="0.14" />
              <stop offset="55%" stopColor="#E2C285" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#E2C285" stopOpacity="0.015" />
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
            <path d={pathD} fill="none" stroke="#F1F5F9" strokeWidth="1.5" strokeOpacity="0.88" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          )}
        </svg>
        <div className="relative w-9 shrink-0 h-full pointer-events-none">
          <span className="absolute right-0 font-label text-[10px] text-[#F1F5F9]/50 tabular leading-none" style={{ top: `${(padT / H) * 100}%`, transform: 'translateY(-50%)' }}>100%</span>
          <span className="absolute right-0 font-label text-[10px] text-[#F1F5F9]/50 tabular leading-none" style={{ top: `${(y50 / H) * 100}%`, transform: 'translateY(-50%)' }}>50%</span>
        </div>
      </div>

      {/* Directly anchored underneath (0px gap): 5px recessed ribbon, exact same track width */}
      <div className="w-full flex">
        <div className="flex-1 h-[5px] rounded-[2px] bg-white/[0.05] overflow-hidden">
          <svg viewBox={`0 0 ${W} 5`} preserveAspectRatio="none" className="w-full h-full block" aria-hidden="true">
            {intervals.filter((iv) => iv.widthPct > 0).map((iv, i) => (
              <rect
                key={`r${i}`}
                x={(iv.startPct / 100) * W}
                y={0}
                width={Math.max(0.6, (iv.widthPct / 100) * W)}
                height={5}
                fill={iv.mode === 'battery' ? '#E2C285' : '#7BB8D4'}
              />
            ))}
          </svg>
        </div>
        <div className="w-9 shrink-0" />
      </div>

      <div className="w-full flex pr-9 mt-2">
        <AxisTicks ticks={ticks} className="flex-1" />
      </div>
    </div>
  );
}
