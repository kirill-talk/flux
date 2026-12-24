import React from 'react';

export default function DiagnosticsKpis({ kpis, compact = false }) {
  if (compact) {
    return (
      <div className="w-full border-t border-white/[0.08] pt-3.5 pb-1 grid grid-cols-2 gap-x-5 gap-y-4 items-start shrink-0">
        {kpis.map((k, i) => (
          <div key={`${i}-${k.label}`} className="flex flex-col items-start text-left gap-1 min-w-0">
            <span className="font-label text-[9.5px] text-on-variant uppercase tracking-wider leading-none">{k.labelShort || k.label}</span>
            <div className={`font-display text-[22px] min-[390px]:text-[23px] font-semibold tabular-nums leading-none whitespace-nowrap ${k.accent || 'text-on-surface'}`}>{k.val}</div>
            <span className="font-label text-[10px] text-on-variant tabular-nums leading-tight mt-0.5">{k.subShort || k.sub}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="w-full mt-auto pt-5 lg:pt-6 grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6 items-start shrink-0">
      {kpis.map((k, i) => (
        <div key={`${i}-${k.label}`} className="flex flex-col gap-1.5 min-w-0">
          <span className="micro-label">{k.label}</span>
          <div className={`font-display text-[28px] lg:text-[32px] 2xl:text-[38px] font-semibold tabular-nums leading-none whitespace-nowrap ${k.accent || 'text-on-surface'}`}>{k.val}</div>
          <span className="font-label text-[11px] lg:text-[12px] text-on-variant/80 tabular-nums mt-0.5 whitespace-nowrap">{k.sub}</span>
        </div>
      ))}
    </div>
  );
}
