import React from 'react';
import AxisTicks from '../../../shared/ui/AxisTicks.jsx';
import { buildTimeAxisTicks } from '../../../shared/utils/axisTime.js';

function niceHalfKw(buckets) {
  let max = 1500;
  for (const b of buckets) {
    if (!b.hasData) continue;
    const up = (b.loadW || 0) + (b.chargeW || 0) + (b.invW || 0);
    const down = (b.gridW || 0) + (b.dischargeW || 0);
    max = Math.max(max, up, down);
  }
  return Math.max(2, Math.ceil(max / 1000));
}

/** Catmull-Rom to cubic Bezier smooth line through [x, y] points. */
function smoothPath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

const yPct = (y) => `${(y / 340) * 100}%`;
const socY = (s) => 22 + (100 - Math.max(0, Math.min(100, Number(s) || 0))) * 1.44;

export default function EnergyPulseDesktop({ data, selectedIdx, onSelect, rangeDays = 1, tzOffset = 120 }) {
  const buckets = data?.buckets || [];
  const W = 1312, H = 340;
  const plotX = 34, plotW = 1238, padR = W - plotX - plotW; // plotRight = 1272, padR = 40
  const zeroY = 172;
  const maxHalf = niceHalfKw(buckets);
  const pxPerKw = 124 / maxHalf;
  const yScale = (w) => (Math.max(0, w || 0) / 1000) * pxPerKw;
  const gridLevels = Array.from({ length: maxHalf }, (_, i) => i + 1).reverse();

  const domainStart = data?.rangeStartTs || buckets[0]?.startTs || 0;
  const domainEnd = data?.rangeEndTs || buckets[buckets.length - 1]?.endTs || domainStart + 86400000;
  const span = Math.max(3600000, domainEnd - domainStart);
  const xOfTs = (ts) => plotX + Math.max(0, Math.min(1, (ts - domainStart) / span)) * plotW;
  const bucketMs = buckets[0] ? buckets[0].endTs - buckets[0].startTs : 1800000;
  const slotW = plotW * (bucketMs / span);
  const barW = Math.max(1.6, Math.min(4, slotW * 0.2));

  const socPts = [];
  buckets.forEach((b, i) => {
    if (b.hasData && b.soc !== null && b.soc !== undefined) {
      socPts.push({ i, x: xOfTs((b.startTs + b.endTs) / 2), y: socY(b.soc), soc: b.soc });
    }
  });
  const socD = smoothPath(socPts.map((p) => [p.x, p.y]));
  const selBucket = selectedIdx !== null ? buckets[selectedIdx] : null;
  const selX = selBucket ? xOfTs((selBucket.startTs + selBucket.endTs) / 2) : null;
  const selSocPt = selBucket ? socPts.find((p) => p.i === selectedIdx) : null;
  const axisTicks = buildTimeAxisTicks(domainStart, domainEnd, rangeDays, false, tzOffset);

  return (
    <div className="w-full relative select-none" onMouseLeave={() => onSelect(null)}>
      <div className="relative w-full">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block overflow-visible" role="img" aria-label="Energy balance pulse">
          {gridLevels.map((k) => {
            const dy = k * pxPerKw;
            return (
              <g key={k}>
                <line x1={plotX} x2={plotX + plotW} y1={zeroY - dy} y2={zeroY - dy} stroke="rgba(241,245,249,0.05)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <line x1={plotX} x2={plotX + plotW} y1={zeroY + dy} y2={zeroY + dy} stroke="rgba(241,245,249,0.05)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              </g>
            );
          })}
          <line x1={plotX} x2={plotX + plotW} y1={zeroY} y2={zeroY} stroke="rgba(241,245,249,0.24)" strokeWidth="1" vectorEffect="non-scaling-stroke" />

          {buckets.map((b, i) => {
            const cx = xOfTs((b.startTs + b.endTs) / 2);
            const x = cx - barW / 2;
            const slotLeft = cx - Math.max(slotW, plotW / Math.max(1, buckets.length)) / 2;
            const hitW = Math.max(slotW, plotW / Math.max(1, buckets.length));
            if (!b.hasData) {
              return <rect key={b.startTs} x={slotLeft} y={10} width={hitW} height={zeroY + 124 - 10} fill="transparent" className="cursor-pointer" onMouseEnter={() => onSelect(i)} onClick={() => onSelect(i)} />;
            }
            const dim = selectedIdx !== null && selectedIdx !== i ? 0.42 : 1;
            const hInv = yScale(b.invW), hLoad = yScale(b.loadW), hCharge = yScale(b.chargeW);
            const hGrid = yScale(b.gridW), hDisch = yScale(b.dischargeW);
            const bars = [];
            let curY = zeroY - 1.5;
            for (const seg of [
              { key: 'i', h: hInv, fill: '#8E9AAF' },
              { key: 'l', h: hLoad, fill: '#E2C285' },
              { key: 'c', h: hCharge, fill: '#66B89A' },
            ]) {
              if (seg.h <= 0.5) continue;
              bars.push({ ...seg, y: curY - seg.h, rx: 0.8 });
              curY -= seg.h + 0.8;
            }
            if (bars.length) bars[bars.length - 1].rx = 1.5;

            const down = [];
            let downY = zeroY + 1.5;
            if (hGrid > 0.5) {
              down.push({ key: 'g', y: downY, h: hGrid, fill: '#7BB8D4', rx: hDisch > 0.5 ? 0.8 : 1.5 });
              downY += hGrid + 0.8;
            }
            if (hDisch > 0.5) down.push({ key: 'd', y: downY, h: hDisch, fill: '#D48C7B', rx: 1.5 });

            return (
              <g key={b.startTs} opacity={dim} className="cursor-pointer" onMouseEnter={() => onSelect(i)} onClick={() => onSelect(i)}>
                {[...bars, ...down].map((r) => <rect key={r.key} x={x} y={r.y} width={barW} height={r.h} rx={r.rx} fill={r.fill} />)}
                <rect x={slotLeft} y={10} width={hitW} height={zeroY + 124 - 10} fill="transparent" />
              </g>
            );
          })}

          {selX !== null && (
            <line x1={selX} x2={selX} y1={72} y2={306} stroke="#CBD5E1" strokeOpacity="0.32" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          )}
          {socD && <path d={socD} fill="none" stroke="#F1F5F9" strokeWidth="1.5" strokeOpacity="0.82" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
          {selSocPt && <circle cx={selSocPt.x} cy={selSocPt.y} r="3" fill="#F1F5F9" />}
        </svg>

        {/* Left kW ticks (fixed crisp 10px, exact SVG y positions) */}
        {gridLevels.map((k) => (
          <React.Fragment key={`lbl-${k}`}>
            <span className="pointer-events-none absolute -translate-y-1/2 font-label text-[10px] leading-none text-[#9AA5B4]/60 tabular-nums text-right" style={{ right: `${((W - 26) / W) * 100}%`, top: yPct(zeroY - k * pxPerKw) }}>{k}kW</span>
            <span className="pointer-events-none absolute -translate-y-1/2 font-label text-[10px] leading-none text-[#9AA5B4]/60 tabular-nums text-right" style={{ right: `${((W - 26) / W) * 100}%`, top: yPct(zeroY + k * pxPerKw) }}>{k}kW</span>
          </React.Fragment>
        ))}
        <span className="pointer-events-none absolute -translate-y-1/2 font-label text-[10px] leading-none text-[#9AA5B4]/60 tabular-nums text-right" style={{ right: `${((W - 26) / W) * 100}%`, top: yPct(zeroY) }}>0</span>
        <span className="pointer-events-none absolute -translate-y-1/2 font-label text-[10px] leading-none text-[#F1F5F9]/55 tabular-nums" style={{ left: `${(1280 / W) * 100}%`, top: yPct(22) }}>100%</span>
        <span className="pointer-events-none absolute -translate-y-1/2 font-label text-[10px] leading-none text-[#F1F5F9]/55 tabular-nums" style={{ left: `${(1280 / W) * 100}%`, top: yPct(94) }}>50%</span>
      </div>

      <div className="w-full mt-2.5" style={{ paddingLeft: `${(plotX / W) * 100}%`, paddingRight: `${(padR / W) * 100}%` }}>
        <AxisTicks ticks={axisTicks} className="text-[11px] text-[#9AA5B4]/75" />
      </div>
    </div>
  );
}
