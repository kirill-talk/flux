import React from 'react';

/** Horizontal connector line with end dots and centered glass power pill. */
export default function FlowConnector({ watts = 0, color = 'ice', arrow = '→', active = true, label = null }) {
  const palette = {
    ice: { line: 'bg-[#7BB8D4]/65', dot: 'bg-[#7BB8D4]', text: 'text-[#9FD0EC]' },
    champagne: { line: 'bg-[#E2C285]/70', dot: 'bg-[#E2C285]', text: 'text-champagne' },
    muted: { line: 'bg-white/15', dot: 'bg-white/25', text: 'text-on-variant' },
  }[active ? color : 'muted'] || { line: 'bg-white/15', dot: 'bg-white/25', text: 'text-on-variant' };

  return (
    <div className="flex-1 relative flex items-center px-2 min-w-[80px]">
      <div className={`w-1.5 h-1.5 rounded-full ${palette.dot} shrink-0`} />
      <div className={`h-px flex-1 ${palette.line}`} />
      <div className={`w-1.5 h-1.5 rounded-full ${palette.dot} shrink-0`} />
      <span className={`absolute left-1/2 -translate-x-1/2 glass-pill rounded-full px-3.5 py-1 text-[12px] font-mono tabular whitespace-nowrap ${palette.text}`}>
        {label || `${arrow} ${Math.round(watts)} W`}
      </span>
    </div>
  );
}
