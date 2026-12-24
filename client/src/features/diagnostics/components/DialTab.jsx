import React, { useId } from 'react';

/**
 * Hardware dial tab from Stitch Diagnostics.
 * Desktop: 184px sculptural ring (r=77, 4.5px arc) + ambient halo.
 * Mobile: compact 100px ring (r=47, 2.6px arc) with single sub-line, per Mobile Diagnostics mockup.
 */
export default function DialTab({
  channel, label, value, unit, sub1, sub2, sub2Class = 'text-[#66B89A]',
  sub1Class = 'text-on-variant', mobileSub, mobileSubClass,
  pct = 0, color = '#66B89A', active = false, onClick, compact = false,
}) {
  const uid = useId().replace(/:/g, '');

  if (compact) {
    const C = 2 * Math.PI * 47;
    const len = (Math.max(0, Math.min(100, pct || 0)) / 100) * C;
    const halo = active ? { boxShadow: `0 0 26px ${color}2E, inset 0 0 18px ${color}14` } : undefined;
    return (
      <button
        type="button"
        role="tab"
        aria-selected={active ? 'true' : 'false'}
        data-channel={channel}
        onClick={onClick}
        className={`group relative w-[clamp(94px,26.4vw,106px)] h-[clamp(94px,26.4vw,106px)] shrink-0 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer focus:outline-none ${active ? 'opacity-100' : 'opacity-80 hover:opacity-95'}`}
        style={halo}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full block" aria-hidden="true">
          <circle cx="50" cy="50" r="47" fill={active ? 'rgba(29,34,42,0.45)' : 'rgba(29,34,42,0.34)'} stroke="rgba(255,255,255,0.10)" strokeWidth="2.6" />
          <circle
            cx="50" cy="50" r="47" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round"
            pathLength={C} strokeDasharray={`${len.toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 50 50)"
            className="ring-arc-transition"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1 pointer-events-none">
          <span className={`font-label text-[8px] uppercase tracking-[0.08em] leading-none mb-1 whitespace-nowrap ${active ? '' : 'text-[#9AA5B4]'}`} style={active ? { color } : undefined}>{label}</span>
          <span className="font-display text-[16.5px] font-semibold text-[#F1F5F9] tabular-nums leading-none whitespace-nowrap">{value}{unit ? ` ${unit}` : ''}</span>
          {(mobileSub || sub1) && <span className={`font-label text-[9.5px] tabular-nums leading-none mt-1.5 whitespace-nowrap ${mobileSubClass || sub1Class || 'text-on-variant'}`}>{mobileSub || sub1}</span>}
        </div>
      </button>
    );
  }

  const C = 2 * Math.PI * 77;
  const len = Math.max(0, Math.min(C, (Math.max(0, Math.min(100, pct || 0)) / 100) * C));
  const fillTint = channel === 'bms' ? 'rgba(102,184,154,0.035)' : channel === 'grid' ? 'rgba(123,184,212,0.045)' : 'rgba(226,194,133,0.03)';
  const haloRgb = channel === 'bms' ? '102,184,154' : channel === 'grid' ? '123,184,212' : '226,194,133';

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active ? 'true' : 'false'}
      data-channel={channel}
      onClick={onClick}
      className={`group relative w-[clamp(136px,14vw,184px)] h-[clamp(136px,14vw,184px)] shrink-0 flex items-center justify-center transition-all duration-300 cursor-pointer focus:outline-none ${active ? 'opacity-100' : 'opacity-[0.78] hover:opacity-95'}`}
    >
      <div
        className={`pointer-events-none absolute -inset-6 rounded-full transition-opacity duration-500 ${active ? 'opacity-100' : 'opacity-0'}`}
        style={{ background: `radial-gradient(circle, rgba(${haloRgb},0.18) 0%, rgba(${haloRgb},0.06) 48%, transparent 72%)` }}
      />
      <svg viewBox="0 0 184 184" className="relative z-10 w-full h-full block overflow-visible" aria-hidden="true">
        <defs>
          <filter id={`dial-glow-${uid}`} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <circle cx="92" cy="92" r="77" fill={fillTint} />
        <circle cx="92" cy="92" r="87" fill="none" stroke={`rgba(${haloRgb},0.22)`} strokeWidth="1" className={`transition-opacity duration-300 ${active ? 'opacity-100' : 'opacity-0'}`} />
        <circle cx="92" cy="92" r="77" fill="none" stroke="rgba(15,19,24,0.30)" strokeWidth="4.5" />
        {channel === 'grid' && (
          <circle cx="92" cy="92" r="70" fill="none" stroke="rgba(123,184,212,0.20)" strokeWidth="1.5" strokeDasharray="2 4" />
        )}
        {channel === 'thermal' && (
          <circle cx="92" cy="92" r="69" fill="none" stroke="rgba(226,194,133,0.12)" strokeWidth="1.5" strokeDasharray="3 5" />
        )}
        <circle
          cx="92" cy="92" r="77" fill="none" stroke={color} strokeWidth="4.5" strokeLinecap="round"
          strokeDasharray={`${len.toFixed(1)} ${(C - len).toFixed(1)}`} transform="rotate(-90 92 92)"
          filter={`url(#dial-glow-${uid})`} className="ring-arc-transition"
        />
      </svg>

      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-[11%] pointer-events-none">
        <span className="font-label text-[9px] text-on-variant uppercase tracking-[0.06em] leading-tight whitespace-nowrap max-w-full">{label}</span>
        <span className="font-display text-[24px] 2xl:text-[28px] font-semibold text-[#F1F5F9] tabular-nums leading-tight mt-1 whitespace-nowrap">
          {value}{unit && <span className="text-[13px] font-normal text-on-variant ml-0.5">{unit}</span>}
        </span>
        {sub1 && <span className="font-label text-[10px] text-on-variant tabular-nums mt-1.5 leading-tight whitespace-nowrap max-w-full">{sub1}</span>}
        {sub2 && <span className={`font-label text-[10px] tabular-nums mt-1 leading-tight whitespace-nowrap max-w-full ${sub2Class}`}>{sub2}</span>}
      </div>
    </button>
  );
}
