import React from 'react';

export default function SegmentedBar({ segments = [], height = 6, gap = 4, className = '' }) {
  const clean = segments.filter((s) => Number(s.pct) > 0.05);
  return (
    <div className={`w-full flex overflow-hidden ${className}`} style={{ height, gap, background: 'rgba(24,29,35,0.85)', borderRadius: 2, padding: '2px' }}>
      {clean.map((s, i) => (
        <div
          key={s.key || i}
          className="h-full rounded-[1px] transition-all duration-500"
          style={{ width: `${Math.min(100, s.pct)}%`, backgroundColor: s.color, minWidth: 2 }}
        />
      ))}
    </div>
  );
}
