import React, { useState, useMemo, useEffect } from 'react';
import PeriodControls from '../../shared/ui/PeriodControls.jsx';
import SegmentedBar from '../../shared/ui/SegmentedBar.jsx';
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

      {/* Desktop chart card */}
      <div className="hidden lg:flex flex-col flex-1 min-h-[360px] justify-between py-2">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
          <span className="micro-label">{t('cons.pulse')}</span>
          <div className="flex items-center flex-wrap gap-2.5 text-[11.5px] font-label text-on-variant">
            <span className="text-champagne">↑</span>
            <Dot color="bg-champagne" label={t('metric.load')} /><Dot color="bg-sage" label={t('metric.charge')} /><Dot color="bg-muted" label={t('metric.inv')} />
            <span className="mx-2 text-muted/60">|</span>
            <span className="text-ice">↓</span>
            <Dot color="bg-ice" label={t('metric.grid')} /><Dot color="bg-coral" label={t('metric.discharge')} />
            <span className="mx-2 text-muted/60">|</span><span className="text-on-surface">—</span> SOC %
          </div>
        </div>
        <div className="relative flex-1 flex items-center">
          <EnergyPulseDesktop data={q.data} selectedIdx={selectedIdx} onSelect={setSelectedIdx} rangeDays={rangeDays} />
          {selectedBucket && (
            <div className="absolute top-0 left-1/2 -translate-x-1/2 z-30 w-[372px] max-w-[calc(100vw-48px)] pointer-events-none flex justify-center">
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

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 sm:gap-x-6 gap-y-4 sm:gap-y-6 border-t border-white/10 pt-4 lg:pt-5 mt-1 lg:mt-auto">
        <Kpi title={t('cons.homeLoad')}>
          <Big value={Number(s.consumptionKwh || 0).toFixed(2)} unit="kWh" />
          <Sub>{t('metric.grid')} {s.gridImportKwh ?? 0} · {t('metric.inv')} {s.inverterLossKwh ?? 0} kWh</Sub>
        </Kpi>
        <Kpi title={t('cons.batteryFlow')}>
          <Big value={netStr} unit="kWh" accent={netFlow < 0 ? 'text-sage' : 'text-champagne'} />
          <Sub>{t('cons.charged')} +{s.batteryChargeKwh ?? 0} kWh</Sub>
        </Kpi>
        <Kpi title={t('cons.autonomy')}>
          <Big value={`${s.autonomyPct ?? 0}%`} accent="text-sage" />
          <SegmentedBar className="mt-3 max-w-[200px]" height={5} segments={[{ pct: s.batterySharePct || 0, color: '#8CCDB9' }, { pct: s.gridSharePct || 0, color: '#8FC5E8' }]} />
          <Sub>{t('metric.bat')} {s.batterySharePct ?? 0}% · {t('metric.grid')} {s.gridSharePct ?? 0}%</Sub>
        </Kpi>
        <Kpi title={t('cons.estCost')}>
          <Big value={Number(s.costTotalUah || 0).toFixed(2)} unit="₴" />
          <SegmentedBar className="mt-3 max-w-[200px]" height={5} segments={[{ pct: costShareDay(s), color: '#E2C285' }, { pct: 100 - costShareDay(s), color: '#8FC5E8' }]} />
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

function Dot({ color, label }) {
  return <span className="inline-flex items-center gap-1.5"><span className={`w-1.5 h-1.5 rounded-full ${color}`} />{label}</span>;
}
function Kpi({ title, children }) {
  return <div><div className="micro-label text-[10px] lg:text-[11px] mb-1.5">{title}</div>{children}</div>;
}
function Big({ value, unit, accent = '' }) {
  const unitCls = unit === '₴'
    ? 'text-[18px] lg:text-[23px] font-medium text-on-variant ml-1 align-baseline'
    : 'text-[12px] lg:text-[15px] font-normal text-on-variant ml-1';
  return (
    <div className={`font-display text-[23px] sm:text-[28px] lg:text-[32px] 2xl:text-[38px] font-semibold tracking-tight tabular leading-none whitespace-nowrap ${accent || 'text-on-surface'}`}>
      {value}{unit && <span className={unitCls}>{unit}</span>}
    </div>
  );
}
function Sub({ children }) {
  return <div className="text-[10px] lg:text-[12px] font-label text-on-variant/80 mt-1.5 tabular whitespace-nowrap">{children}</div>;
}
