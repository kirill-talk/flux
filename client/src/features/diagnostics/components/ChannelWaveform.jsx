import React, { useId, useRef, useState } from 'react';
import AxisTicks from '../../../shared/ui/AxisTicks.jsx';
import { buildTimeAxisTicks, fmtTsTime, fmtTsDateShort } from '../../../shared/utils/axisTime.js';
import { useCompactViewport } from '../../../shared/hooks/useMediaQuery.js';
import { useFluxStore } from '../../../app/FluxContext.jsx';

const W = 1312, H = 250, padT = 18, padB = 12;
const plotH = H - padT - padB;

function buildLine(pts) {
  if (!pts.length) return '';
  let d = `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) d += ` L ${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)}`;
  return d;
}

function nearestIdx(pts, targetTs) {
  let lo = 0, hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].ts < targetTs) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && Math.abs(pts[lo - 1].ts - targetTs) <= Math.abs(pts[lo].ts - targetTs)) return lo - 1;
  return lo;
}

export default function ChannelWaveform({ channel, series = [], stats = {}, loading = false, rangeDays = 1, rangeStartTs, rangeEndTs, tzOffset = 120 }) {
  const { t } = useFluxStore();
  const compact = useCompactViewport();
  const uid = useId().replace(/:/g, '');
  const plotRef = useRef(null);
  const [hover, setHover] = useState(null);

  const now = Date.now();
  const domainStart = rangeStartTs || series[0]?.ts || 0;
  const rawEnd = rangeEndTs || series[series.length - 1]?.ts || domainStart + 86400000;
  const isToday = now > domainStart && now < rawEnd;
  const domainEnd = rangeDays <= 1 && isToday ? Math.max(domainStart + 600000, now) : rawEnd;
  const domainSpan = Math.max(600000, domainEnd - domainStart);
  const xPctOf = (ts) => Math.max(0, Math.min(100, ((ts - domainStart) / domainSpan) * 100));

  const titleKey = channel === 'bms' ? 'diag.bmsTelemetry' : channel === 'thermal' ? 'diag.thermalTelemetry' : 'diag.gridVoltage';
  let readoutFull = '', readoutShort = '';
  let yTicks = [];
  let paths = [];
  let minInfo = null;
  let nominalY = null;
  let pts = [];

  if (channel === 'bms') {
    pts = series.filter((p) => Number.isFinite(p.soc));
    const maxCur = Math.max(10, ...pts.map((p) => Math.abs(p.currentA || 0)));
    const curScale = Math.ceil(maxCur / 10) * 10;
    const ySoc = (soc) => padT + ((100 - soc) / 100) * (plotH * 0.62);
    const yCur = (a) => padT + plotH - ((a + curScale) / (2 * curScale)) * plotH;
    readoutFull = `${t('diag.scale')} 0–100% SOC · ${t('diag.bmsCurrentAxis')} ±${curScale} A`;
    readoutShort = `0–100% · ±${curScale} A`;
    yTicks = [{ y: ySoc(100), label: '100%' }, { y: ySoc(50), label: '50%' }, { y: yCur(0), label: '0 A' }];
    const mk = (fn) => pts.map((p) => [xPctOf(p.ts) / 100 * W, fn(p)]);
    const socPts = mk((p) => ySoc(p.soc));
    const curPts = mk((p) => yCur(p.currentA || 0));
    const socPath = buildLine(socPts), curPath = buildLine(curPts);
    if (socPath) paths.push({ d: socPath, color: '#66B89A', w: 1.75, area: true });
    if (curPath) paths.push({ d: curPath, color: '#7BB8D4', w: 1.5, opacity: 0.85 });
  } else if (channel === 'thermal') {
    pts = series.filter((p) => Number.isFinite(p.tInner));
    const all = pts.flatMap((p) => [p.tInner, p.r1, p.r2, p.tBat].filter((v) => Number.isFinite(v)));
    const lo = all.length ? Math.floor((Math.min(...all) - 3) / 5) * 5 : 20;
    const hi = all.length ? Math.ceil((Math.max(...all) + 3) / 5) * 5 : 50;
    const yT = (v) => padT + ((hi - v) / Math.max(5, hi - lo)) * plotH;
    readoutFull = `${t('diag.scale')} ${lo}–${hi}°C`;
    readoutShort = `${lo}–${hi}°C`;
    yTicks = [hi, Math.round((hi + lo) / 2), lo].map((v) => ({ y: yT(v), label: `${v}°` }));
    const mk = (key) => buildLine(pts.map((p) => [xPctOf(p.ts) / 100 * W, yT(Number.isFinite(p[key]) ? p[key] : p.tInner)]));
    const curves = [
      { d: mk('r1'), color: '#9AA5B4', w: 1.5, opacity: 0.65 },
      { d: mk('tBat'), color: '#66B89A', w: 1.5, opacity: 0.8 },
      { d: mk('tInner'), color: '#E2C285', w: 1.75, opacity: 0.92 },
      { d: mk('r2'), color: '#D48C7B', w: 1.5, opacity: 0.9 },
    ];
    paths.push(...curves.filter((c) => c.d));
  } else {
    pts = series.filter((p) => Number.isFinite(p.v) && p.v > 40);
    const minV = stats.minV ?? (pts.length ? Math.min(...pts.map((p) => p.v)) : 208);
    const maxV = stats.maxV ?? (pts.length ? Math.max(...pts.map((p) => p.v)) : 234);
    const yMin = Math.min(200, Math.floor(minV / 10) * 10);
    const yMax = Math.max(240, Math.ceil(maxV / 10) * 10);
    const yV = (v) => padT + ((yMax - v) / (yMax - yMin)) * plotH;
    readoutFull = `${t('diag.scale')} ${yMin}–${yMax} V · ${t('diag.nominal')} 230 V`;
    readoutShort = `${yMin}–${yMax} V`;
    nominalY = yV(230);
    const step = (yMax - yMin) > 50 || compact ? 20 : 10;
    for (let v = yMax; v >= yMin; v -= step) yTicks.push({ y: yV(v), label: `${v}V`, major: v === 230 });
    if (compact && !yTicks.some((x) => x.label === '230V')) yTicks.push({ y: yV(230), label: '230V', major: true });
    yTicks.sort((a, b) => a.y - b.y);
    let minPt = null;
    for (const p of pts) if (!minPt || p.v < minPt.v) minPt = p;
    if (pts.length) {
      const coords = pts.map((p) => [xPctOf(p.ts) / 100 * W, yV(p.v)]);
      const line = buildLine(coords);
      paths.push({ d: line, color: '#7BB8D4', w: 1.75, opacity: 0.96, area: true });
      if (minPt) {
        const idx = pts.indexOf(minPt);
        minInfo = { xPct: (coords[idx][0] / W) * 100, yPct: (coords[idx][1] / H) * 100, label: `${minPt.v.toFixed(0)} V · ${fmtTsTime(minPt.ts, tzOffset)}` };
      }
    }
  }

  // Crosshair markers in percentage space (round in screen pixels, never squashed by SVG)
  const markersFor = (p) => {
    if (!p) return [];
    const xPct = xPctOf(p.ts);
    if (channel === 'bms') {
      const maxCur = Math.max(10, ...pts.map((v) => Math.abs(v.currentA || 0)));
      const curScale = Math.ceil(maxCur / 10) * 10;
      return [
        { xPct, yPct: (padT + ((100 - p.soc) / 100) * (plotH * 0.62)) / H * 100, color: '#66B89A' },
        { xPct, yPct: (padT + plotH - ((p.currentA || 0) + curScale) / (2 * curScale) * plotH) / H * 100, color: '#7BB8D4' },
      ];
    }
    if (channel === 'thermal') {
      const all = pts.flatMap((v) => [v.tInner, v.r1, v.r2, v.tBat].filter((n) => Number.isFinite(n)));
      const lo = all.length ? Math.floor((Math.min(...all) - 3) / 5) * 5 : 20;
      const hi = all.length ? Math.ceil((Math.max(...all) + 3) / 5) * 5 : 50;
      const yT = (v) => padT + ((hi - v) / Math.max(5, hi - lo)) * plotH;
      return [
        { xPct, yPct: yT(p.tInner) / H * 100, color: '#E2C285' },
        { xPct, yPct: yT(p.r2 ?? p.tInner) / H * 100, color: '#D48C7B' },
      ];
    }
    const minV = stats.minV ?? 208, maxV = stats.maxV ?? 234;
    const yMin = Math.min(200, Math.floor(minV / 10) * 10), yMax = Math.max(240, Math.ceil(maxV / 10) * 10);
    const y = padT + ((yMax - p.v) / (yMax - yMin)) * plotH;
    return [{ xPct, yPct: y / H * 100, color: '#7BB8D4' }];
  };

  const ticks = buildTimeAxisTicks(domainStart, domainEnd, rangeDays, compact, tzOffset);
  const lineColor = channel === 'bms' ? '#66B89A' : '#7BB8D4';
  const hoverIdx = hover && hover.idx < pts.length ? hover.idx : null;
  const hp = hoverIdx !== null ? pts[hoverIdx] : null;
  const hpMarkers = hp ? markersFor(hp) : [];

  const onMove = (e) => {
    if (!plotRef.current || pts.length < 2) return;
    const rect = plotRef.current.getBoundingClientRect();
    const clientX = e.touches?.[0]?.clientX ?? e.clientX;
    if (!Number.isFinite(clientX)) return;
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const targetTs = domainStart + frac * domainSpan;
    setHover({ idx: nearestIdx(pts, targetTs), w: rect.width, h: rect.height });
  };

  // Tooltip placement inside plot bounds (never covers hovered point on compact screens)
  let tipStyle = { left: 8, top: 8 };
  if (hover && hp) {
    const cardW = compact ? Math.min(236, hover.w - 12) : 248;
    const cardH = channel === 'thermal' ? 168 : channel === 'bms' ? 132 : 150;
    const px = (xPctOf(hp.ts) / 100) * hover.w;
    const py = hpMarkers[0] ? (hpMarkers[0].yPct / 100) * hover.h : hover.h / 2;
    let left = px + 18;
    if (left + cardW > hover.w - 6) left = px - cardW - 18;
    if (compact || left < 6 || left > hover.w - cardW - 6) {
      left = Math.max(6, Math.min(hover.w - cardW - 6, px - cardW / 2));
      const top = py > hover.h * 0.52 ? py - cardH - 14 : py + 14;
      tipStyle = { left: Math.max(4, left), top: Math.max(4, Math.min(hover.h - cardH - 4, top)), width: cardW };
    } else {
      tipStyle = { left, top: Math.max(4, Math.min(hover.h - cardH - 4, py - cardH / 2)), width: cardW };
    }
  }

  return (
    <section className="relative z-10 w-full border-t border-white/[0.10] pt-2.5 lg:pt-3 flex flex-col overflow-hidden" aria-label={t(titleKey)}>
      <div className="flex items-center justify-between gap-2 shrink-0">
        <span className="font-label text-[9.5px] lg:text-[11px] font-medium text-[#F1F5F9]/90 uppercase tracking-[0.1em]">{t(titleKey)}</span>
        <span className="font-label text-[9.5px] lg:text-[11px] text-on-variant/80 tabular-nums">{compact ? readoutShort : readoutFull}</span>
      </div>

      <div key={channel} className="w-full mt-2 lg:mt-2.5 chart-swap">
        {loading && !series.length ? (
          <div className="skel w-full h-[176px] lg:h-[240px]" />
        ) : series.length < 2 ? (
          <div className="h-[180px] flex items-center justify-center text-xs font-label text-on-variant">{t('diag.noSamples')}</div>
        ) : (
          <>
            <div className="flex w-full h-[172px] sm:h-[200px] lg:h-[clamp(200px,19vw,250px)]">
              <div
                ref={plotRef}
                className="relative flex-1 h-full min-w-0 cursor-crosshair touch-pan-y"
                onMouseMove={onMove}
                onMouseLeave={() => setHover(null)}
                onClick={onMove}
                onTouchStart={onMove}
              >
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full block overflow-visible" aria-hidden="true">
                  <defs>
                    <linearGradient id={`fade-${uid}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={lineColor} stopOpacity="0.2" />
                      <stop offset="100%" stopColor={lineColor} stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  {yTicks.map((tk, i) => (
                    <line key={`g${i}`} x1={0} x2={W} y1={tk.y} y2={tk.y} stroke={tk.major ? 'rgba(241,245,249,0.09)' : 'rgba(241,245,249,0.05)'} strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  ))}
                  {channel === 'grid' && nominalY !== null && (
                    <line x1={0} x2={W} y1={nominalY} y2={nominalY} stroke="rgba(241,245,249,0.18)" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                  )}
                  {paths.map((p, idx) => (
                    <g key={idx}>
                      {p.area && <path d={`${p.d} L ${(xPctOf(pts[pts.length - 1].ts) / 100 * W).toFixed(1)},${H - padB} L ${(xPctOf(pts[0].ts) / 100 * W).toFixed(1)},${H - padB} Z`} fill={`url(#fade-${uid})`} />}
                      <path d={p.d} fill="none" stroke={p.color} strokeWidth={p.w} strokeOpacity={p.opacity || 0.95} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                    </g>
                  ))}
                  {hp && (
                    <line x1={(xPctOf(hp.ts) / 100) * W} x2={(xPctOf(hp.ts) / 100) * W} y1={padT - 4} y2={H - padB} stroke="rgba(241,245,249,0.45)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  )}
                </svg>

                {minInfo && channel === 'grid' && hoverIdx === null && (
                  <div className="absolute pointer-events-none" style={{ left: `${minInfo.xPct}%`, top: `${minInfo.yPct}%` }}>
                    <div className="w-2.5 h-2.5 -ml-[5px] -mt-[5px] rounded-full bg-[#F1F5F9] border-2 border-[#7BB8D4]" />
                    <div className="absolute left-1/2 -translate-x-1/2 top-2 text-[10px] font-label text-[#8FD0EC] whitespace-nowrap tabular-nums">{minInfo.label}</div>
                  </div>
                )}

                {hpMarkers.map((mk, i) => (
                  <span
                    key={`hm${i}`}
                    className="pointer-events-none absolute w-2.5 h-2.5 rounded-full -ml-[5px] -mt-[5px] ring-4 ring-white/10"
                    style={{ left: `${mk.xPct}%`, top: `${mk.yPct}%`, background: mk.color, border: '1.5px solid #1E242C' }}
                  />
                ))}

                {hp && (
                  <div className="absolute z-30 tooltip-solid rounded-xl p-3 text-[12px] font-mono text-on-surface pointer-events-none shadow-2xl" style={tipStyle}>
                    <div className="text-[12px] font-semibold text-on-surface tabular whitespace-nowrap pb-2 mb-2 border-b border-white/10">
                      {rangeDays > 1 ? `${fmtTsDateShort(hp.ts, tzOffset)} · ` : ''}{fmtTsTime(hp.ts, tzOffset, true)}
                    </div>
                    {channel === 'grid' && (
                      <div className="space-y-1.5 tabular">
                        <TipRow dot="#7BB8D4" label={t('diag.outputV')} val={`${Number(hp.v).toFixed(1)} V`} accent="text-[#8FC5E8]" />
                        {hp.freq ? <TipRow label={t('diag.frequency')} val={`${Number(hp.freq).toFixed(2)} Hz`} /> : null}
                        <TipRow label={t('diag.deviation')} val={`${hp.v - 230 >= 0 ? '+' : ''}${(hp.v - 230).toFixed(1)} V`} />
                        {typeof hp.gridIn === 'boolean' && (
                          <TipRow label={t('diag.gridInputState')} val={hp.gridIn ? t('diag.inputOnline') : t('diag.inputOffline')} accent={hp.gridIn ? 'text-sage' : 'text-champagne'} />
                        )}
                      </div>
                    )}
                    {channel === 'bms' && (
                      <div className="space-y-1.5 tabular">
                        <TipRow dot="#66B89A" label="SOC" val={`${hp.soc}%`} accent="text-sage" />
                        <TipRow dot="#7BB8D4" label={t('diag.bmsCurrent')} val={`${hp.currentA > 0 ? '+' : ''}${Number(hp.currentA || 0).toFixed(1)} A`} />
                        <div className="text-[10.5px] text-on-variant pt-0.5">{hp.currentA > 0.5 ? t('metric.chg') : hp.currentA < -0.5 ? t('metric.disch') : '—'}</div>
                      </div>
                    )}
                    {channel === 'thermal' && (
                      <div className="space-y-1.5 tabular">
                        <TipRow dot="#E2C285" label={t('diag.coreShort')} val={`${Number(hp.tInner).toFixed(1)}°C`} accent="text-champagne" />
                        <TipRow dot="#9AA5B4" label={t('diag.r1Short')} val={`${Number(hp.r1 ?? hp.tInner).toFixed(1)}°C`} />
                        <TipRow dot="#D48C7B" label={t('diag.r2Short')} val={`${Number(hp.r2 ?? hp.tInner).toFixed(1)}°C`} />
                        <TipRow dot="#66B89A" label={t('diag.batTempShort')} val={`${Number(hp.tBat ?? 0).toFixed(1)}°C`} />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="relative w-10 sm:w-11 shrink-0 h-full pointer-events-none">
                {yTicks.map((tk, i) => (
                  <span
                    key={`t${i}`}
                    className={`absolute right-0 -translate-y-1/2 font-label text-[9.5px] lg:text-[10px] tabular-nums leading-none ${tk.major ? 'text-[#F1F5F9]/75' : 'text-[#F1F5F9]/50'}`}
                    style={{ top: `${(tk.y / H) * 100}%` }}
                  >
                    {tk.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex w-full mt-1.5">
              <AxisTicks ticks={ticks} className="flex-1 min-w-0" />
              <div className="w-10 sm:w-11 shrink-0" />
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function TipRow({ dot, label, val, accent = 'text-on-surface' }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="inline-flex items-center gap-1.5 text-on-variant text-[11.5px]">{dot && <span className="w-2 h-2 rounded-full" style={{ background: dot }} />}{label}</span>
      <span className={`font-semibold ${accent}`}>{val}</span>
    </div>
  );
}
