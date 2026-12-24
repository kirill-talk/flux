import React, { useId } from 'react';

/**
 * Hardware dial tab from Stitch Diagnostics: r=77 arc 4.5px round-capped,
 * thin 1px outer halo only on active dial, inactive dials dimmed to 78%.
 */
export default function DialTab({
  channel, label, value, unit, sub1, sub2, sub2Class = 'text-[#66B89A]',
  pct = 0, color = '#66B89A', active = false, onClick,
}) {
  const uid = useId().replace(/:/g, '');
  const C = 2 * Math.PI * 77; // 483.81
  const len = Math.max(0, Math.min(C, (Math.max(0, Math.min(100, pct || 0)) / 100) * C));
  const fillTint = channel === 'bms' ? 'rgba(102,184,154,0.035)' : channel === 'grid' ? 'rgba(123,184,212,0.045)' : 'rgba(226,194,133,0.03)';
  const haloColor = channel === 'bms' ? 'rgba(102,184,154,0.32)' : channel === 'grid' ? 'rgba(123,184,212,0.34)' : 'rgba(226,194,133,0.32)';

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active ? 'true' : 'false'}
      data-channel={channel}
      onClick={onClick}
      className={`group relative w-[clamp(104px,28vw,196px)] h-[clamp(104px,28vw,196px)] min-w-0 shrink-0 flex items-center justify-center transition-all duration-300 cursor-pointer focus:outline-none ${active ? 'opacity-100 scale-[1.02]' : 'opacity-[0.78] hover:opacity-95 hover:scale-[1.01]'}`}
    >
      <svg viewBox="0 0 184 184" className="w-full h-full block overflow-visible" aria-hidden="true">
        <defs>
          <filter id={`dial-glow-${uid}`} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <circle cx="92" cy="92" r="77" fill={fillTint} />
        <circle
          cx="92" cy="92" r="87" fill="none" stroke={haloColor} strokeWidth="1"
          className={`transition-opacity duration-300 ${active ? 'opacity-100' : 'opacity-0'}`}
        />
        <circle cx="92" cy="92" r="87" fill="none" stroke="rgba(241,245,249,0.10)" strokeWidth="1" className={`transition-opacity duration-300 ${active ? 'opacity-40' : 'opacity-100'}`} />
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

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-[11%] overflow-hidden pointer-events-none">
        <span className="font-label text-[clamp(6.5px,2vw,9px)] text-on-variant uppercase tracking-[0.06em] leading-tight whitespace-nowrap max-w-full overflow-hidden">{label}</span>
        <span className="font-display text-[clamp(17px,4.8vw,26px)] 2xl:text-[30px] font-semibold text-[#F1F5F9] tabular-nums leading-tight mt-0.5 whitespace-nowrap">
          {value}{unit && <span className="text-[10px] lg:text-[14px] font-normal text-on-variant ml-0.5">{unit}</span>}
        </span>
        {sub1 && <span className="font-label text-[clamp(6.5px,1.9vw,10.5px)] text-on-variant tabular-nums mt-1 leading-tight whitespace-nowrap max-w-full">{sub1}</span>}
        {sub2 && <span className={`font-label text-[clamp(6px,1.8vw,10px)] tabular-nums mt-0.5 leading-tight whitespace-nowrap max-w-full ${sub2Class}`}>{sub2}</span>}
      </div>
    </button>
  );
}
