import React, { useId } from 'react';
import { timeHM } from '../../../shared/utils/format.js';
import { useFluxStore } from '../../../app/FluxContext.jsx';

const W = 1312, H = 250, padT = 18, padB = 12;
const plotH = H - padT - padB;

function toSec(t) {
  const str = String(t || '');
  const p = str.includes(' ') ? str.split(' ')[1] : str;
  const [h, m, s] = p.split(':').map(Number);
  return Number.isFinite(h) ? h * 3600 + (m || 0) * 60 + (s || 0) : null;
}

function buildLine(pts) {
  if (!pts.length) return '';
  let d = `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) d += ` L ${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)}`;
  return d;
}

export default function ChannelWaveform({ channel, series = [], stats = {}, loading = false, rangeDays = 1, range }) {
  const { t } = useFluxStore();
  const uid = useId().replace(/:/g, '');

  const s0 = series.length ? toSec(series[0].time) : null;
  const s1 = series.length ? toSec(series[series.length - 1].time) : null;
  const rangeSec = Math.max(3600, (rangeDays || 1) * 86400);

  const xOf = (item, i) => {
    if (rangeDays > 1 && Number.isFinite(item.ts) && range?.from) {
      const startTs = Date.parse(`${range.from}T00:00:00Z`) - 120 * 60000;
      return (Math.max(0, Math.min(1, (item.ts - startTs) / (rangeSec * 1000))) * W);
    }
    const s = toSec(item.time);
    if (s !== null && s0 !== null && s1 !== null) {
      const denom = Math.max(1800, s1 - s0);
      return (Math.max(0, Math.min(1, (s - s0) / denom)) * W);
    }
    return (i / Math.max(1, series.length - 1)) * W;
  };

  const titleKey = channel === 'bms' ? 'diag.bmsTelemetry' : channel === 'thermal' ? 'diag.thermalTelemetry' : 'diag.gridVoltage';
  let readout = '';
  let yTicks = [];
  let paths = [];
  let minInfo = null;
  let nominalY = null;

  if (channel === 'bms') {
    const vals = series.filter((p) => Number.isFinite(p.soc));
    const maxCur = Math.max(10, ...vals.map((p) => Math.abs(p.currentA || 0)));
    const curScale = Math.ceil(maxCur / 10) * 10;
    const ySoc = (soc) => padT + ((100 - soc) / 100) * (plotH * 0.62);
    const yCur = (a) => padT + plotH - ((a + curScale) / (2 * curScale)) * plotH;
    readout = `${t('diag.scale')} 0–100% SOC · ${t('diag.bmsCurrentAxis')} ±${curScale} A`;
    yTicks = [{ y: ySoc(100), label: '100%' }, { y: ySoc(50), label: '50%' }, { y: yCur(0), label: '0 A' }];
    const socPath = buildLine(vals.map((p, i) => [xOf(p, i), ySoc(p.soc)]));
    const curPath = buildLine(vals.map((p, i) => [xOf(p, i), yCur(p.currentA || 0)]));
    if (socPath) paths.push({ d: socPath, color: '#66B89A', w: 1.75, area: `${socPath} L ${xOf(vals[vals.length - 1], vals.length - 1).toFixed(1)},${H - padB} L 0,${H - padB} Z` });
    if (curPath) paths.push({ d: curPath, color: '#7BB8D4', w: 1.5, opacity: 0.85 });
  } else if (channel === 'thermal') {
    const vals = series.filter((p) => Number.isFinite(p.tInner));
    const all = vals.flatMap((p) => [p.tInner, p.r1, p.r2, p.tBat].filter((v) => Number.isFinite(v)));
    const lo = all.length ? Math.floor((Math.min(...all) - 3) / 5) * 5 : 20;
    const hi = all.length ? Math.ceil((Math.max(...all) + 3) / 5) * 5 : 50;
    const yT = (v) => padT + ((hi - v) / Math.max(5, hi - lo)) * plotH;
    readout = `${t('diag.scale')} ${lo}–${hi}°C`;
    yTicks = [hi, Math.round((hi + lo) / 2), lo].map((v) => ({ y: yT(v), label: `${v}°C` }));
    const mk = (key) => buildLine(vals.map((p, i) => [xOf(p, i), yT(Number.isFinite(p[key]) ? p[key] : p.tInner)]));
    const pR1 = mk('r1'), pBat = mk('tBat'), pCore = mk('tInner'), pR2 = mk('r2');
    if (pR1) paths.push({ d: pR1, color: '#9AA5B4', w: 1.5, opacity: 0.65 });
    if (pBat) paths.push({ d: pBat, color: '#66B89A', w: 1.5, opacity: 0.8 });
    if (pCore) paths.push({ d: pCore, color: '#E2C285', w: 1.75, opacity: 0.92 });
    if (pR2) paths.push({ d: pR2, color: '#D48C7B', w: 1.5, opacity: 0.9 });
  } else {
    const vals = series.filter((p) => Number.isFinite(p.v) && p.v > 40);
    const minV = stats.minV ?? (vals.length ? Math.min(...vals.map((p) => p.v)) : 208);
    const maxV = stats.maxV ?? (vals.length ? Math.max(...vals.map((p) => p.v)) : 234);
    const yMin = Math.min(200, Math.floor(minV / 10) * 10);
    const yMax = Math.max(240, Math.ceil(maxV / 10) * 10);
    const yV = (v) => padT + ((yMax - v) / (yMax - yMin)) * plotH;
    readout = `${t('diag.scale')} ${yMin}–${yMax} V · ${t('diag.nominal')} 230 V`;
    nominalY = yV(230);
    yTicks = [];
    for (let v = yMax; v >= yMin; v -= 10) yTicks.push({ y: yV(v), label: `${v}V`, key: v });
    let minPt = null;
    for (const p of vals) if (!minPt || p.v < minPt.v) minPt = p;
    if (vals.length) {
      const pts = vals.map((p, i) => [xOf(p, i), yV(p.v)]);
      const line = buildLine(pts);
      paths.push({ d: line, color: '#7BB8D4', w: 1.75, opacity: 0.96, area: `${line} L ${pts[pts.length - 1][0].toFixed(1)},${H - padB} L ${pts[0][0].toFixed(1)},${H - padB} Z` });
      if (minPt) {
        const idx = vals.indexOf(minPt);
        minInfo = { xPct: (pts[idx][0] / W) * 100, yPct: (pts[idx][1] / H) * 100, label: `${minPt.v.toFixed(0)} V · ${timeHM(minPt.time)}` };
      }
    }
  }

  // Time axis labels (avoid overlapping edge labels)
  const xLabels = [];
  if (rangeDays <= 1 && series.length > 1 && s0 !== null && s1 !== null) {
    const totalSpanSec = Math.max(1800, s1 - s0);
    const stepSec = totalSpanSec <= 4 * 3600 ? 3600 : totalSpanSec <= 12 * 3600 ? 7200 : 10800;
    const firstEven = Math.ceil(s0 / stepSec) * stepSec;
    for (let sec = firstEven; sec <= s1; sec += stepSec) {
      const pct = ((sec - s0) / totalSpanSec) * 100;
      if (pct > 14 && pct < 86) {
        const hh = Math.floor(sec / 3600) % 24;
        const mm = Math.floor((sec % 3600) / 60);
        xLabels.push({ left: pct, text: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` });
      }
    }
  }

  const lineColor = channel === 'bms' ? '#66B89A' : '#7BB8D4';

  return (
    <section className="relative z-10 w-full border-t border-white/[0.10] pt-3 flex flex-col overflow-hidden" aria-label={t(titleKey)}>
      <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <span className="font-label text-[10.5px] lg:text-[11px] font-medium text-[#F1F5F9]/90 uppercase tracking-[0.1em]">{t(titleKey)}</span>
        <span className="font-label text-[10.5px] lg:text-[11px] text-on-variant/80 tabular-nums">{readout}</span>
      </div>

      <div key={channel} className="w-full mt-2.5 chart-swap">
        {loading && !series.length ? (
          <div className="skel w-full h-[clamp(190px,20vw,250px)]" />
        ) : series.length < 2 ? (
          <div className="h-[200px] flex items-center justify-center text-xs font-label text-on-variant border-b border-white/10">{t('diag.noSamples')}</div>
        ) : (
          <>
            <div className="flex w-full h-[clamp(190px,20vw,250px)]">
              <div className="relative flex-1 h-full min-w-0">
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full block overflow-visible" aria-hidden="true">
                  <defs>
                    <linearGradient id={`fade-${uid}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={lineColor} stopOpacity="0.18" />
                      <stop offset="100%" stopColor={lineColor} stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  {yTicks.map((tk, i) => (
                    <line key={`g${i}`} x1={0} x2={W} y1={tk.y} y2={tk.y} stroke="rgba(241,245,249,0.05)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  ))}
                  {channel === 'grid' && nominalY !== null && (
                    <line x1={0} x2={W} y1={nominalY} y2={nominalY} stroke="rgba(241,245,249,0.18)" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                  )}
                  {paths.map((p, idx) => (
                    <g key={idx}>
                      {p.area && <path d={p.area} fill={`url(#fade-${uid})`} />}
                      <path d={p.d} fill="none" stroke={p.color} strokeWidth={p.w} strokeOpacity={p.opacity || 0.95} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                    </g>
                  ))}
                </svg>
                {minInfo && channel === 'grid' && (
                  <div className="absolute pointer-events-none" style={{ left: `${Math.max(8, Math.min(92, minInfo.xPct))}%`, top: `${minInfo.yPct}%` }}>
                    <div className="w-3 h-3 -ml-1.5 -mt-1.5 rounded-full bg-[#F1F5F9] border-2 border-[#7BB8D4] ring-4 ring-[#7BB8D4]/20" />
                    <div className="absolute left-1/2 -translate-x-1/2 top-3 text-[10.5px] font-label text-[#8FD0EC] whitespace-nowrap tabular-nums">{minInfo.label}</div>
                  </div>
                )}
              </div>

              {/* HTML right Y-axis — crisp proportional text on every viewport width */}
              <div className="relative w-11 shrink-0 h-full pointer-events-none">
                {yTicks.map((tk, i) => (
                  <span
                    key={`t${i}`}
                    className={`absolute right-0 -translate-y-1/2 font-label text-[10px] tabular-nums leading-none ${tk.label === '230V' || tk.label === '50%' ? 'text-[#F1F5F9]/70' : 'text-[#F1F5F9]/50'}`}
                    style={{ top: `${(tk.y / H) * 100}%` }}
                  >
                    {tk.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex w-full mt-2 font-label text-[10.5px] lg:text-[11px] text-on-variant/75 tabular">
              <div className="relative flex-1 h-4 min-w-0">
                <span className="absolute left-0">{rangeDays > 1 ? range?.from?.slice(5) : timeHM(series[0].time)}</span>
                {rangeDays <= 1 && xLabels.map((l, i) => (
                  <span key={i} className="absolute -translate-x-1/2" style={{ left: `${l.left}%` }}>{l.text}</span>
                ))}
                <span className="absolute right-0">{rangeDays > 1 ? range?.to?.slice(5) : timeHM(series[series.length - 1].time)}</span>
              </div>
              <div className="w-11 shrink-0" />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
