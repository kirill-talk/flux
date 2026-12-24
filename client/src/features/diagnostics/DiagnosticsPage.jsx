import React, { useState, useMemo } from 'react';
import { Info } from 'lucide-react';
import PeriodControls from '../../shared/ui/PeriodControls.jsx';
import RingGauge from '../../shared/ui/RingGauge.jsx';
import LockedFeature from '../../shared/ui/LockedFeature.jsx';
import GridVoltageChart from './components/GridVoltageChart.jsx';
import BatteryModulesCard from './components/BatteryModulesCard.jsx';
import { useFluxStore } from '../../app/FluxContext.jsx';
import { useSeriesQuery, useProtectedLive, useNow, useIsDesktop } from '../../shared/hooks/useFluxQueries.js';
import { getPeriodRange, todayLocalStr } from '../../shared/utils/period.js';
import { fmtFixed } from '../../shared/utils/format.js';

export default function DiagnosticsPage() {
  const { isAuthenticated, t, lang } = useFluxStore();
  const [date, setDate] = useState(todayLocalStr);
  const [mode, setMode] = useState('1d');
  const [custom, setCustom] = useState(() => ({ start: todayLocalStr(), end: todayLocalStr() }));
  const [batOpen, setBatOpen] = useState(false);

  const range = useMemo(() => getPeriodRange(mode, date, custom), [mode, date, custom]);
  const q = useSeriesQuery('grid', range, isAuthenticated);
  const liveQ = useProtectedLive(isAuthenticated);
  const now = useNow(30000);
  const isDesktop = useIsDesktop();
  const ringSize = isDesktop ? 178 : 114;

  const s = q.data?.stats || {};
  const live = liveQ.data || null;
  const b = live?.balance || null;
  const onGrid = live ? Boolean(live.isGridOnline) : true;

  if (!isAuthenticated) return <LockedFeature />;

  const vBat = live?.vBat ?? 0;
  const soc = live?.soc ?? b?.soc ?? 0;
  const iBat = live?.iBat ?? 0;
  const tBat = live?.tBat;
  const batTempState = tBat === undefined ? '' : (tBat < 35 ? 'Optimal' : tBat < 45 ? 'Warm' : 'Hot');

  const gridV = onGrid ? (live?.vGrid || s.avgVoltage || 0) : 0;
  const gridFreq = onGrid ? (live?.fGrid || s.freqAvg || 0) : 0;
  const gridStateLabel = !live ? '—' : (!onGrid ? 'Off-grid' : (s.minV && s.minV < 210 ? 'Sag detected' : 'Nominal'));
  const gridStateColor = !onGrid ? 'text-on-variant' : (s.minV && s.minV < 210 ? 'text-champagne' : 'text-sage');

  const tInner = live?.tinner ?? 0;
  const r1 = live?.tradiator1 ?? tInner;
  const r2 = live?.tradiator2 ?? tInner;
  const thermalState = tInner > 65 ? 'Overheat' : tInner > 50 ? 'Elevated' : 'Safe Range';
  const thermalColor = tInner > 65 ? '#E58E82' : tInner > 50 ? '#E2C285' : '#E2C285';

  const endHM = new Date(now).toTimeString().slice(0, 5);
  const underSec = s.underVoltageSec || 0;
  const underStr = `${Math.floor(underSec / 60)}m ${underSec % 60}s`;

  return (
    <div className="flex-1 flex flex-col w-full max-w-[1440px] mx-auto px-4 lg:px-9 py-3 lg:py-5 gap-4 lg:gap-5">
      <PeriodControls
        date={date} onDateChange={setDate} periodMode={mode} onPeriodMode={setMode}
        customRange={custom} onCustomRange={setCustom}
        rightText={mode === '1d' ? `00:05 – ${endHM}` : undefined} lang={lang}
      />

      {/* Three ring gauges */}
      <div className="grid grid-cols-3 gap-2 lg:gap-8 items-center justify-items-center pt-2">
        <div onClick={() => setBatOpen((v) => !v)} title="Toggle Dyness battery modules" className="cursor-pointer flex flex-col items-center">
          <RingGauge size={ringSize} innerPct={live ? soc : null} innerColor="#8CCDB9" innerRadius={122} innerStroke={9}>
            <GaugeInner
              label={t('diag.battery')}
              shortValue={live ? `${fmtFixed(vBat, 1)} V` : '—'}
              sub1={live ? `SOC ${Math.round(soc)}%` : null}
              sub2={live && tBat !== undefined ? `${fmtFixed(tBat, 1)}°C · ${batTempState}` : null}
            />
          </RingGauge>
          <div className="hidden lg:block text-[11px] font-mono text-on-variant mt-2 tabular">{live ? `SOC ${Math.round(soc)}% · ${iBat} A` : '—'}</div>
          {q.data?.batteryHealth?.modules?.length > 1 && (
            <div className="hidden lg:flex items-center gap-1.5 text-[10.5px] font-mono text-on-variant hover:text-champagne mt-2 tabular transition">
              <span>{q.data.batteryHealth.modules.map((m) => `${m.id}: ${m.cycles}`).join('  ·  ')}</span>
              <Info size={11} className="shrink-0 text-champagne/80" />
            </div>
          )}
        </div>

        <div className="flex flex-col items-center">
          <RingGauge size={ringSize} innerPct={live && gridV > 0 ? Math.min(95, (gridV / 230) * 80) : null} innerColor="#7BB8D4" innerRadius={122} innerStroke={9}>
            <GaugeInner
              label={t('diag.grid')}
              shortValue={!live ? '—' : (gridV > 0 ? `${fmtFixed(gridV, 1)} V` : 'OFF')}
              sub1={live ? `${fmtFixed(gridFreq, 1)} Hz` : null}
            />
          </RingGauge>
          <div className={`text-[10.5px] font-mono mt-2 ${gridStateColor}`}>{gridStateLabel}</div>
        </div>

        <div className="flex flex-col items-center">
          <RingGauge size={ringSize} innerPct={live ? Math.min(100, (tInner / 70) * 100) : null} innerColor={thermalColor} innerRadius={122} innerStroke={9}>
            <GaugeInner
              label={t('diag.thermal')}
              shortValue={live ? `${fmtFixed(tInner, 1)}°C` : '—'}
              sub2={live ? `R1 ${fmtFixed(r1, 1)}° · R2 ${fmtFixed(r2, 1)}°` : null}
            />
          </RingGauge>
          <div className="text-[10.5px] font-mono text-on-variant mt-2">{live ? thermalState : '—'}</div>
        </div>
      </div>

      {/* Chart + desktop battery popover */}
      <div className="relative mt-2 lg:mt-6">
        {batOpen && (
          <div className="hidden lg:block absolute left-0 top-4 z-20">
            <BatteryModulesCard health={q.data?.batteryHealth} onClose={() => setBatOpen(false)} />
          </div>
        )}
        <GridVoltageChart series={q.data?.series || []} stats={s} loading={q.isLoading} />
      </div>

      {/* Mobile inline battery card */}
      <div className="lg:hidden">
        <BatteryModulesCard health={q.data?.batteryHealth} inline />
      </div>

      {/* Bottom 4 KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5 border-t border-white/10 pt-5 mt-2 lg:mt-auto">
        <Kpi label={t('diag.avgVoltage')}>
          <Val accent="text-ice">{s.avgVoltage ? `${fmtFixed(s.avgVoltage, 1)} V` : '—'}</Val>
          <Sub>Nominal {s.nominalV || 230} V · {s.deviationPct !== null && s.deviationPct !== undefined ? `${s.deviationPct > 0 ? '+' : ''}${s.deviationPct}%` : '—'}</Sub>
        </Kpi>
        <Kpi label={t('diag.minMax')}>
          <Val>{s.minV && s.maxV ? `${fmtFixed(s.minV, 0)} / ${fmtFixed(s.maxV, 0)} V` : '—'}</Val>
          <Sub>Min at {s.minAt || '—'} · Max at {s.maxAt || '—'}</Sub>
        </Kpi>
        <Kpi label={t('diag.frequency')}>
          <Val>{s.freqAvg ? `${fmtFixed(s.freqAvg, 1)} Hz` : '—'}</Val>
          <Sub>Drift ±{s.freqDrift ?? 0} Hz · {s.freqDrift !== undefined && s.freqDrift < 0.1 ? 'Stable' : 'Variable'}</Sub>
        </Kpi>
        <Kpi label={t('diag.underVoltage')}>
          <Val accent="text-champagne">{underStr}</Val>
          <Sub>Events &lt; 210 V: {s.underVoltageEvents ?? 0}</Sub>
        </Kpi>
      </div>
    </div>
  );
}

function GaugeInner({ label, shortValue, sub1, sub2 }) {
  return (
    <>
      <span className="text-[7px] lg:text-[8.5px] tracking-wider uppercase text-on-variant font-semibold leading-tight px-1">{label}</span>
      <span className="text-[16px] lg:text-[22px] text-on-surface font-normal tabular mt-0.5 leading-tight">{shortValue}</span>
      {sub1 && <span className="text-[8px] lg:text-[10.5px] font-mono text-on-variant mt-1 tabular leading-tight px-1">{sub1}</span>}
      {sub2 && <span className="text-[7.5px] lg:text-[10px] font-mono text-on-variant mt-0.5 tabular leading-tight px-1 whitespace-nowrap">{sub2}</span>}
    </>
  );
}

function Kpi({ label, children }) {
  return <div><div className="micro-label mb-1.5">{label}</div>{children}</div>;
}
function Val({ children, accent = '' }) {
  return <div className={`text-[24px] lg:text-[30px] font-normal tracking-tight tabular leading-tight ${accent || 'text-on-surface'}`}>{children}</div>;
}
function Sub({ children }) {
  return <div className="text-[11px] font-mono text-on-variant mt-1.5 tabular">{children}</div>;
}
