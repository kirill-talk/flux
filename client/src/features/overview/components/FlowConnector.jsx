import React from 'react';

/** Horizontal connector matching Stitch Overview: end dot on outer side, opaque inline flow pill. */
export default function FlowConnector({ watts = 0, color = 'ice', arrow = '→', active = true, label = null, dotSide = 'start' }) {
  const palette = {
    ice: { line: 'bg-[#7BB8D4]/75', dot: 'bg-[#7BB8D4]', text: 'text-[#8FC5E8]' },
    champagne: { line: 'bg-[#E2C285]/75', dot: 'bg-[#E2C285]', text: 'text-champagne' },
  }[active ? color : 'muted'] || { line: 'bg-white/20', dot: 'bg-white/35', text: 'text-on-variant' };

  const dot = <span className={`w-1.5 h-1.5 rounded-full ${palette.dot} shrink-0`} />;
  return (
    <div className="flex-1 relative flex items-center min-w-[72px] mx-2">
      {dotSide === 'start' ? dot : <span className="w-1.5 h-1.5 shrink-0 opacity-0" />}
      <div className={`h-px flex-1 ${palette.line}`} />
      {dotSide === 'end' ? dot : <span className="w-1.5 h-1.5 shrink-0 opacity-0" />}
      <span className={`absolute left-1/2 -translate-x-1/2 flow-pill-inline rounded-full px-3 py-0.5 text-[12px] font-label tabular whitespace-nowrap ${palette.text}`}>
        {label || `${arrow} ${Math.round(watts)} W`}
      </span>
    </div>
  );
}
