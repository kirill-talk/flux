import React, { useState, useMemo, useEffect } from 'react';
import PeriodControls from '../../shared/ui/PeriodControls.jsx';
import LockedFeature from '../../shared/ui/LockedFeature.jsx';
import { useFluxStore } from '../../app/FluxContext.jsx';
import { useSeriesQuery, useNow } from '../../shared/hooks/useFluxQueries.js';
import { getPeriodRange, todayLocalStr } from '../../shared/utils/period.js';
import EnergyPulseDesktop from './components/EnergyPulseDesktop.jsx';
import EnergyPulseMobile from './components/EnergyPulseMobile.jsx';
import ConsumptionTooltip from './components/ConsumptionTooltip.jsx';

export default function ConsumptionPage() {
  const { isAuthenticated, t, lang } = useFluxStore();
  const [date, setDate] = useState(todayLocalStr);
  const [mode, setMode] = useState('1d');
  const [custom, setCustom] = useState(() => ({ start: todayLocalStr(), end: todayLocalStr() }));
  const [selectedIdx, setSelectedIdx] = useState(null);

  const range = useMemo(() => getPeriodRange(mode, date, custom), [mode, date, custom]);
  const rangeDays = useMemo(() => Math.max(1, Math.round((Date.parse(`${range.to}T00:00:00`) - Date.parse(`${range.from}T00:00:00`)) / 86400000) + 1), [range.from, range.to]);
  const q = useSeriesQuery('consumption', range, isAuthenticated);
  useEffect(() => { setSelectedIdx(null); }, [range.from, range.to]);
  const now = useNow(30000);
  const s = q.data?.summary || {};

  if (!isAuthenticated) return <LockedFeature />;

  const isTodaySingle = range.from === todayLocalStr() && range.from === range.to;
  const endStr = isTodaySingle ? new Date(now).toTimeString().slice(0, 5) : '24:00';
  const rightText = mode === '1d' ? `00:04 – ${endStr}` : `${range.from} – ${range.to}`;
  const selectedBucket = selectedIdx !== null ? q.data?.buckets?.[selectedIdx] : null;
  const netFlow = s.batteryFlowNetKwh ?? 0;
  const netStr = `${netFlow >= 0 ? '+' : ''}${Number(netFlow || 0).toFixed(2)}`;

  return (
    <div className="flex-1 flex flex-col w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-9 2xl:px-14 py-3 lg:py-5 gap-3 lg:gap-5">
      <PeriodControls
        date={date} onDateChange={setDate} periodMode={mode} onPeriodMode={setMode}
        customRange={custom} onCustomRange={setCustom} rightText={rightText} lang={lang}
      />

      {q.isLoading && !q.data && <div className="skel h-3 w-36 my-1" />}

      {/* Desktop chart — open canvas matching Stitch */}
      <div className="hidden lg:flex flex-col w-full shrink-0 py-1 my-auto">
        <div className="flex items-center justify-between flex-wrap gap-2 shrink-0">
          <span className="font-label text-[12px] leading-4 font-medium tracking-[0.08em] text-[#BAC4D0] uppercase">{t('cons.pulse')}</span>
          <div className="flex items-center flex-wrap gap-3.5 text-[12px] leading-4 font-label text-[#BAC4D0] tabular-nums">
            <span className="inline-flex items-center gap-2.5">
              <span className="text-[#BAC4D0]/65">↑</span>
              <Dot color="bg-[#E2C285]" label={t('metric.load')} /><Dot color="bg-[#66B89A]" label={t('metric.charge')} /><Dot color="bg-[#8E9AAF]" label={t('metric.inv')} />
            </span>
            <span className="text-[#F1F5F9]/20">|</span>
            <span className="inline-flex items-center gap-2.5">
              <span className="text-[#BAC4D0]/65">↓</span>
              <Dot color="bg-[#7BB8D4]" label={t('metric.grid')} /><Dot color="bg-[#D48C7B]" label={t('metric.discharge')} />
            </span>
            <span className="text-[#F1F5F9]/20">|</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-[1.5px] bg-[#F1F5F9]" />SOC %</span>
          </div>
        </div>
        <div className="relative w-full mt-5">
          <EnergyPulseDesktop data={q.data} selectedIdx={selectedIdx} onSelect={setSelectedIdx} rangeDays={rangeDays} />
          {selectedBucket && (
            <div className="absolute -top-[10px] left-[54.5%] -translate-x-1/2 z-30 w-[372px] max-w-[calc(100vw-48px)] pointer-events-none flex justify-center">
              <div className="pointer-events-auto w-full flex justify-center"><ConsumptionTooltip bucket={selectedBucket} onClose={() => setSelectedIdx(null)} /></div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile horizontal mirrored bars */}
      <div className="lg:hidden relative" onClick={() => setSelectedIdx(null)}>
        <EnergyPulseMobile
          data={q.data} selectedIdx={selectedIdx} onSelect={setSelectedIdx}
          windowLabel={isTodaySingle ? `00:00 – ${endStr}` : `${range.from.slice(8, 10)}.${range.from.slice(5, 7)} – ${range.to.slice(8, 10)}.${range.to.slice(5, 7)}`}
          rangeDays={rangeDays}
        />
      </div>

      {/* KPIs — 4-column minimalist HUD row (no boxes/borders on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 lg:gap-x-12 gap-y-3.5 lg:gap-y-0 border-t border-white/10 lg:border-t-0 pt-3 lg:pt-0 mt-1 shrink-0 items-start">
        <Kpi title={t('cons.homeLoad')}>
          <Big value={Number(s.consumptionKwh || 0).toFixed(2)} unit="kWh" />
          <Sub>{t('metric.grid')} {s.gridImportKwh ?? 0} · {t('metric.inv')} {s.inverterLossKwh ?? 0} kWh</Sub>
        </Kpi>
        <Kpi title={t('cons.batteryFlow')}>
          <Big value={netStr} unit="kWh" accent={netFlow < 0 ? 'text-[#66B89A]' : 'text-champagne'} unitAccent={netFlow < 0 ? 'text-[#66B89A]/80' : ''} />
          <Sub>{t('cons.charged')} +{s.batteryChargeKwh ?? 0} kWh</Sub>
        </Kpi>
        <Kpi title={t('cons.autonomy')}>
          <Big value={`${s.autonomyPct ?? 0}%`} accent="text-[#66B89A]" />
          <HudBar a={s.batterySharePct || 0} ca="#66B89A" cb="#7BB8D4" />
          <Sub>{t('metric.bat')} {s.batterySharePct ?? 0}% · {t('metric.grid')} {s.gridSharePct ?? 0}%</Sub>
        </Kpi>
        <Kpi title={t('cons.estCost')}>
          <Big value={Number(s.costTotalUah || 0).toFixed(2)} unit="₴" />
          <HudBar a={costShareDay(s)} ca="#E2C285" cb="#7BB8D4" />
          <Sub>{t('common.day')} {Number(s.costDayUah || 0).toFixed(2)} ₴ · {t('common.night')} {Number(s.costNightUah || 0).toFixed(2)} ₴</Sub>
        </Kpi>
      </div>
    </div>
  );
}

function costShareDay(s) {
  const total = (s.costDayUah || 0) + (s.costNightUah || 0);
  return total > 0 ? ((s.costDayUah || 0) / total) * 100 : 50;
}

function HudBar({ a, ca, cb }) {
  const pa = Math.max(0, Math.min(100, a));
  return (
    <div className="w-full h-1 rounded-full bg-[#1C2128] overflow-hidden flex items-stretch gap-[2px]">
      <div className="h-full rounded-l-full" style={{ flex: `${pa} 1 0`, background: ca }} />
      <div className="h-full rounded-r-full" style={{ flex: `${100 - pa} 1 0`, background: cb }} />
    </div>
  );
}
function Dot({ color, label }) {
  return <span className="inline-flex items-center gap-1.5"><span className={`w-1.5 h-1.5 rounded-full ${color}`} />{label}</span>;
}
function Kpi({ title, children }) {
  return <div className="flex flex-col gap-1 lg:gap-1.5"><div className="font-label text-[9.5px] lg:text-[12px] leading-4 font-medium tracking-[0.07em] text-[#BAC4D0] uppercase">{title}</div>{children}</div>;
}
function Big({ value, unit, accent = '', unitAccent = '' }) {
  return (
    <div className={`font-display text-[24px] lg:text-[32px] font-semibold leading-none tabular-nums whitespace-nowrap ${accent || 'text-on-surface'}`}>
      {value}{unit && <span className={`text-[14px] lg:text-[18px] font-normal ml-1 ${unitAccent || 'text-[#BAC4D0]'}`}>{unit}</span>}
    </div>
  );
}
function Sub({ children }) {
  return <div className="text-[10px] lg:text-[12px] leading-4 font-label text-[#BAC4D0]/80 tabular-nums whitespace-nowrap">{children}</div>;
}
