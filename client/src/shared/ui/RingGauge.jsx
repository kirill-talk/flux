import React, { useId } from 'react';

export default function RingGauge({
  size = 304,
  innerPct = null, innerColor = '#E2C285', innerTrackColor = 'rgba(24,29,36,0.9)', innerStroke = 6, innerRadius = 122,
  outerPct = null, outerColor = '#8CCDB9', outerStroke = 2.75, outerRadius = 140.5,
  glow = true, track = true, accentArc = false, children,
}) {
  const id = useId().replace(/:/g, '');
  const pIn = innerPct !== null ? Math.max(0, Math.min(100, Number(innerPct) || 0)) : 0;
  const pOut = outerPct !== null ? Math.max(0, Math.min(100, Number(outerPct) || 0)) : 0;
  const insetPct = innerRadius !== null ? ((152 - innerRadius + innerStroke / 2) / 304) * 100 : 12;
  const accentMargin = 1.5; // pathLength units (5.4°) centerline margin on each side of the loss arc
  const accentLen = Math.max(0, (100 - pIn) - accentMargin * 2); // loss share (100 - innerPct) inside the remainder

  return (
    <div className="relative select-none shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 304 304" className="w-full h-full block overflow-visible">
        <defs>
          <filter id={`glow-${id}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {outerPct !== null && (
          <g transform="rotate(-90 152 152)" filter={glow ? `url(#glow-${id})` : undefined}>
            <circle cx="152" cy="152" r={outerRadius} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={outerStroke} />
            {pOut > 0 && (
              <circle
                cx="152" cy="152" r={outerRadius} fill="none" stroke={outerColor} strokeWidth={outerStroke}
                strokeLinecap="round" pathLength={100} strokeDasharray={`${pOut} 100`} className="ring-arc-transition"
              />
            )}
          </g>
        )}
        {innerPct !== null && track && (
          <circle cx="152" cy="152" r={innerRadius} fill="none" stroke={innerTrackColor} strokeWidth={innerStroke} />
        )}
        {innerPct !== null && pIn > 0 && (
          <circle
            cx="152" cy="152" r={innerRadius} fill="none" stroke={innerColor} strokeWidth={innerStroke}
            strokeLinecap="round" pathLength={100} strokeDasharray={`${pIn} ${100 - pIn}`}
            transform="rotate(-90 152 152)" className="ring-arc-transition"
            style={glow ? { filter: `drop-shadow(0 0 6px ${innerColor}40)` } : undefined}
          />
        )}
        {innerPct !== null && accentArc && accentLen > 0.5 && (
          <circle
            cx="152" cy="152" r={innerRadius} fill="none" stroke="#9CA6B2" strokeWidth={innerStroke}
            strokeLinecap="round" pathLength={100}
            strokeDasharray={`${accentLen} 100`}
            transform={`rotate(${-90 + (pIn + accentMargin) * 3.6} 152 152)`}
          />
        )}
      </svg>
      {children && (
        <div
          className="absolute rounded-full ring-interior flex flex-col items-center justify-center text-center"
          style={{ inset: `${insetPct}%` }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
