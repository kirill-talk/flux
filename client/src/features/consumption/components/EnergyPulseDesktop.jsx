import React from 'react';

function niceMaxPower(buckets) {
  let max = 600;
  for (const b of buckets) {
    if (!b.hasData) continue;
    max = Math.max(max, (b.loadW || 0) + (b.chargeW || 0) + (b.invW || 0), (b.gridW || 0) + (b.dischargeW || 0));
  }
  return Math.ceil(max / 1000) * 1000 || 1000;
}

export default function EnergyPulseDesktop({ data, selectedIdx, onSelect }) {
  const buckets = data?.buckets || [];
  const W = 1200, H = 360;
  const padL = 48, padR = 44, padT = 22, padB = 34;
  const plotW = W - padL - padR;
  const zeroY = padT + (H - padT - padB) / 2;
  const halfH = (H - padT - padB) / 2 - 8;
  const maxP = niceMaxPower(buckets);
  const maxScaleKw = Math.ceil(maxP / 1000);
  const slotW = plotW / Math.max(1, buckets.length);
  const barW = Math.max(3, slotW * 0.34);

  const yScale = (w) => (w / maxP) * halfH;
  const socY = (soc) => padT + ((100 - Math.max(0, Math.min(100, soc || 0))) / 100) * (H - padT - padB);

  const socPoints = buckets.filter((b) => b.hasData && b.soc !== null).map((b, i) => {
    const idx = buckets.indexOf(b);
    return `${padL + (idx + 0.5) * slotW},${socY(b.soc)}`;
  }).join(' ');

  const axisLabels = [0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => {
    const idx = Math.min(buckets.length - 1, Math.round((h * 60) / (data?.bucketMinutes || 30)));
    return { label: h === 24 ? '24:00' : `${String(h).padStart(2, '0')}:00`, x: padL + Math.min(plotW, idx * slotW) };
  });

  return (
    <div className="w-full relative" onMouseLeave={() => onSelect(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Energy balance pulse">
        {/* Horizontal grid lines & left kW labels */}
        {Array.from({ length: maxScaleKw + 1 }, (_, k) => k).map((k) => {
          const dy = yScale(k * 1000);
          if (k === 0) return <line key="zero" x1={padL} x2={W - padR} y1={zeroY} y2={zeroY} stroke="rgba(255,255,255,0.14)" strokeWidth="1" />;
          return (
            <g key={k}>
              <line x1={padL} x2={W - padR} y1={zeroY - dy} y2={zeroY - dy} stroke="rgba(255,255,255,0.04)" strokeDasharray="3 4" />
              <text x={padL - 10} y={zeroY - dy + 3} textAnchor="end" fontSize="10" fill="#8F99A6" fontFamily="monospace">{k}kW</text>
              <text x={padL - 10} y={zeroY + dy + 3} textAnchor="end" fontSize="10" fill="#8F99A6" fontFamily="monospace">{k}kW</text>
            </g>
          );
        })}
        <text x={padL - 10} y={zeroY + 3} textAnchor="end" fontSize="10" fill="#8F99A6" fontFamily="monospace">0</text>
        <text x={W - padR + 8} y={padT + 6} fontSize="9.5" fill="#8F99A6" fontFamily="monospace">100%</text>
        <text x={W - padR + 8} y={(padT + H - padB) / 2 + 3} fontSize="9.5" fill="#8F99A6" fontFamily="monospace">50%</text>

        {buckets.map((b, i) => {
          const cx = padL + (i + 0.5) * slotW;
          const x = cx - barW / 2;
          if (!b.hasData) {
            return (
              <g key={b.startTs} onMouseEnter={() => onSelect(i)} onClick={() => onSelect(i)} className="cursor-pointer">
                <rect x={x} y={zeroY - 8} width={barW} height={7} rx="1" fill="#5A6472" opacity="0.35" />
                <rect x={x} y={zeroY + 1} width={barW} height={7} rx="1" fill="#5A6472" opacity="0.35" />
                <rect x={cx - slotW / 2} y={padT} width={slotW} height={H - padT - padB} fill="transparent" />
              </g>
            );
          }
          const lH = yScale(b.loadW), cH = yScale(b.chargeW), iH = yScale(b.invW);
          const gH = yScale(b.gridW), dH = yScale(b.dischargeW);
          const dim = selectedIdx !== null && selectedIdx !== i ? 0.55 : 0.95;
          return (
            <g key={b.startTs} opacity={dim} className="cursor-pointer" onMouseEnter={() => onSelect(i)} onClick={() => onSelect(i)}>
              {/* Outflow stack upward: Load, Charge, Inv */}
              <rect x={x} y={zeroY - lH} width={barW} height={Math.max(0, lH)} fill="#E2C285" rx="1" />
              <rect x={x} y={zeroY - lH - cH} width={barW} height={Math.max(0, cH)} fill="#8CCDB9" rx="1" />
              <rect x={x} y={zeroY - lH - cH - iH} width={barW} height={Math.max(0, iH)} fill="#9AA4B2" rx="1" />
              {/* Supply stack downward: Grid, Discharge */}
              <rect x={x} y={zeroY} width={barW} height={Math.max(0, gH)} fill="#8FC5E8" rx="1" />
              <rect x={x} y={zeroY + gH} width={barW} height={Math.max(0, dH)} fill="#E58E82" rx="1" />
              <rect x={cx - slotW / 2} y={padT} width={slotW} height={H - padT - padB} fill="transparent" />
            </g>
          );
        })}

        {socPoints && (
          <polyline points={socPoints} fill="none" stroke="#F1F5F9" strokeWidth="1.5" strokeOpacity="0.88" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {selectedIdx !== null && buckets[selectedIdx] && (
          <line x1={padL + (selectedIdx + 0.5) * slotW} x2={padL + (selectedIdx + 0.5) * slotW} y1={padT} y2={H - padB} stroke="rgba(255,255,255,0.25)" strokeDasharray="3 3" />
        )}

        {axisLabels.map((a) => (
          <text key={a.label} x={Math.min(W - padR, a.x)} y={H - 8} textAnchor="middle" fontSize="10" fill="#8F99A6" fontFamily="monospace">{a.label}</text>
        ))}
      </svg>
    </div>
  );
}
