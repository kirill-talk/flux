import React from 'react';

/** Horizontally positioned tick labels with safe edge alignment (zero overlap). */
export default function AxisTicks({ ticks = [], className = '' }) {
  return (
    <div className={`relative w-full h-4 font-label text-[10.5px] lg:text-[11px] text-on-variant/80 tabular-nums ${className}`}>
      {ticks.map((tk, i) => (
        <span
          key={`${tk.label}-${i}`}
          className="absolute top-0 whitespace-nowrap leading-4"
          style={{
            left: `${tk.pct}%`,
            transform: tk.edge === 'left' ? 'none' : tk.edge === 'right' ? 'translateX(-100%)' : 'translateX(-50%)',
          }}
        >
          {tk.label}
        </span>
      ))}
    </div>
  );
}
