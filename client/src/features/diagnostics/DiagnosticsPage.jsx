import React, { useState, useMemo } from 'react';
import { Info } from 'lucide-react';
import PeriodControls from '../../shared/ui/PeriodControls.jsx';
import LockedFeature from '../../shared/ui/LockedFeature.jsx';
import DialTab from './components/DialTab.jsx';
import ChannelWaveform from './components/ChannelWaveform.jsx';
import BatteryModulesCard from './components/BatteryModulesCard.jsx';
import { useFluxStore } from '../../app/FluxContext.jsx';
import { useSeriesQuery, useProtectedLive } from '../../shared/hooks/useFluxQueries.js';
import { getPeriodRange, todayLocalStr } from '../../shared/utils/period.js';
import { fmtFixed } from '../../shared/utils/format.js';

export default function DiagnosticsPage() {
  const { isAuthenticated, t, lang } = useFluxStore();
  const [date, setDate] = useState(todayLocalStr);
  const [mode, setMode] = useState('1d');
  const [custom, setCustom] = useState(() => ({ start: todayLocalStr(), end: todayLocalStr() }));
  const [channel, setChannel] = useState('grid'); // Default active channel: Grid (output voltage)
  const [batOpen, setBatOpen] = useState(false);

  const range = useMemo(() => getPeriodRange(mode, date, custom), [mode, date, custom]);
  const rangeDays = Math.max(1, Math.round((Date.parse(range.to) - Date.parse(range.from)) / 86400000) + 1);
  const q = useSeriesQuery(channel, range, isAuthenticated);
  const liveQ = useProtectedLive(isAuthenticated);

  const s = q.data?.stats || {};
  const series = q.data?.series || [];
  const live = liveQ.data || null;
  const b = live?.balance || null;

  const vBat = live?.vBat ?? 0;
  const soc = live?.soc ?? b?.soc ?? 0;
  const iBat = live?.iBat ?? 0;
  const tBat = live?.tBat;
  const batTempState = tBat === undefined ? '' : tBat < 35 ? t('diag.optimal') : tBat < 45 ? t('diag.warm') : t('diag.hot');

  // Output voltage on inverter output (EPS), present on both city grid and battery
  const epsV = live ? (live.vEps ?? (live.isGridOnline ? live.vGrid : 0) ?? 0) : 0;
  const epsF = live ? (live.fEps ?? live.fGrid ?? 0) : 0;
  const gridStateLabel = !live ? '' : (epsV < 50 ? t('diag.standby') : (epsV >= 205 && epsV <= 246 ? t('diag.nominal') : t('diag.sag')));

  const tInner = live?.tinner ?? 0;
  const r1 = live?.tradiator1 ?? tInner;
  const r2 = live?.tradiator2 ?? tInner;
  const thermalState = tInner > 65 ? t('diag.overheat') : tInner > 50 ? t('diag.elevated') : t('diag.safeRange');

  const modules = q.data?.batteryHealth?.modules || [];
  const underSec = s.underVoltageSec || 0;
  const underStr = `${Math.floor(underSec / 60)}m ${underSec % 60}s`;

  const kpis = useMemo(() => {
    if (channel === 'bms') {
      const socs = series.map((p) => p.soc).filter((v) => Number.isFinite(v) && v > 0);
      const curs = series.map((p) => p.currentA || 0);
      const minS = socs.length ? Math.min(...socs) : null;
      const maxS = socs.length ? Math.max(...socs) : null;
      const maxChg = curs.length ? Math.max(...curs) : 0;
      const maxDis = curs.length ? Math.min(...curs) : 0;
      return [
        { label: t('diag.packVoltage'), val: live ? `${fmtFixed(vBat, 1)} V` : '—', accent: 'text-sage', sub: t('diag.balanced') },
        { label: t('diag.soc'), val: live ? `${Math.round(soc)}%` : '—', sub: minS !== null ? `${t('diag.minAt')} ${minS}% · Max ${maxS}%` : '—' },
        { label: t('diag.bmsCurrent'), val: live ? `${iBat > 0 ? '+' : ''}${fmtFixed(iBat, 1)} A` : '—', sub: `${t('diag.chargePeak')} +${Math.max(0, maxChg).toFixed(1)} A` },
        { label: t('diag.bmsTemp'), val: tBat !== undefined ? `${fmtFixed(tBat, 1)}°C` : '—', accent: 'text-sage', sub: `${fmtFixed(tBat ?? 0, 1)}°C · ${batTempState || t('diag.optimal')}` },
      ];
    }
    if (channel === 'thermal') {
      const r2s = series.map((p) => p.r2).filter((v) => Number.isFinite(v));
      const maxR2 = r2s.length ? Math.max(...r2s).toFixed(1) : (r2 ? fmtFixed(r2, 1) : '—');
      const margin = live ? (45 - tInner) : null;
      return [
        { label: t('diag.inverterCore'), val: live ? `${fmtFixed(tInner, 1)}°C` : '—', accent: 'text-champagne', sub: t('diag.nominalUnder45') },
        { label: t('diag.heatsinkR1R2'), val: live ? `${fmtFixed(r1, 1)} / ${fmtFixed(r2, 1)}°` : '—', sub: `R2 Peak ${maxR2}°C` },
        { label: t('diag.batteryTemp'), val: tBat !== undefined ? `${fmtFixed(tBat, 1)}°C` : '—', sub: tBat !== undefined ? `${batTempState || t('diag.optimal')}` : '—' },
        { label: t('diag.thermalMargin'), val: margin !== null ? `+${margin.toFixed(1)}°C` : '—', accent: 'text-sage', sub: t('diag.safeOperating') },
      ];
    }
    return [
      { label: t('diag.avgVoltage'), val: s.avgVoltage ? `${fmtFixed(s.avgVoltage, 1)} V` : '—', accent: 'text-ice', sub: `${t('diag.nominal')} ${s.nominalV || 230} V · ${s.deviationPct !== null && s.deviationPct !== undefined ? `${s.deviationPct > 0 ? '+' : ''}${s.deviationPct}%` : '—'}` },
      { label: t('diag.minMax'), val: s.minV && s.maxV ? `${fmtFixed(s.minV, 0)} / ${fmtFixed(s.maxV, 0)} V` : '—', sub: `${t('diag.minAt')} ${s.minAt || '—'} · ${t('diag.maxAt')} ${s.maxAt || '—'}` },
      { label: t('diag.frequency'), val: s.freqAvg ? `${fmtFixed(s.freqAvg, 1)} Hz` : (live ? `${fmtFixed(epsF, 1)} Hz` : '—'), sub: `${t('diag.drift')} ±${s.freqDrift ?? 0} Hz · ${s.freqDrift !== undefined && s.freqDrift < 0.1 ? t('diag.stable') : t('diag.variable')}` },
      { label: t('diag.underVoltage'), val: s.avgVoltage !== undefined ? underStr : '—', accent: 'text-champagne', sub: `${t('diag.eventsUnder')} < 210 V: ${s.underVoltageEvents ?? 0}` },
    ];
  }, [channel, series, s, live, vBat, soc, iBat, tBat, tInner, r1, r2, epsF, underStr, batTempState, t]);

  if (!isAuthenticated) return <LockedFeature />;

  return (
    <div className="flex-1 flex flex-col w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-9 2xl:px-14 py-3 lg:py-5 gap-4">
      <PeriodControls
        date={date} onDateChange={setDate} periodMode={mode} onPeriodMode={setMode}
        customRange={custom} onCustomRange={setCustom}
        rightText={mode === '1d' ? t('uptime.24hWindow') : `${range.from} – ${range.to}`} lang={lang}
      />

      {/* Hardware dial tabs: click switches lower waveform & KPIs */}
      <div className="relative w-full pt-3 lg:pt-6 px-0 sm:px-6 lg:px-[96px] xl:px-[130px] flex items-start justify-between gap-1 shrink-0 overflow-hidden" role="tablist" aria-label={t('nav.diagnostics')}>
        <div className="flex flex-col items-center relative min-w-0">
          <DialTab
            channel="bms" label={t('diag.battery')} value={live ? fmtFixed(vBat, 1) : '—'} unit="V"
            sub1={live ? `SOC ${Math.round(soc)}% · ${iBat} A` : null}
            sub2={live && tBat !== undefined ? `${fmtFixed(tBat, 1)}°C · ${batTempState}` : null}
            sub2Class="text-[#66B89A]/90"
            pct={soc} color="#66B89A" active={channel === 'bms'} onClick={() => setChannel('bms')}
          />
          {modules.length > 0 && (
            <button
              type="button"
              onClick={() => setBatOpen((v) => !v)}
              aria-expanded={batOpen}
              title={t('diag.batteryCyclesHint')}
              className="mt-1.5 inline-flex items-center justify-center gap-1.5 font-label text-[10px] lg:text-[10.5px] text-[#9AA5B4] hover:text-[#F1F5F9] tabular-nums whitespace-nowrap transition-colors duration-state-change min-h-[22px]"
            >
              <span>{modules.map((m) => `${m.id}: ${m.cycles}`).join(' · ')}</span>
              <Info size={11} className="shrink-0 text-champagne/80" />
            </button>
          )}
          {batOpen && q.data?.batteryHealth && (
            <div className="hidden lg:block absolute left-1/2 -translate-x-1/2 top-[calc(100%+8px)] z-30 page-enter">
              <BatteryModulesCard health={q.data.batteryHealth} onClose={() => setBatOpen(false)} />
            </div>
          )}
        </div>

        <div className="flex flex-col items-center min-w-0">
          <DialTab
            channel="grid" label={t('diag.grid')} value={live ? (epsV > 0 ? fmtFixed(epsV, 1) : '0') : '—'} unit="V"
            sub1={live ? `${fmtFixed(epsF, 1)} Hz${channel === 'grid' && s.minV ? ` · ${t('diag.minShort')} ${fmtFixed(s.minV, 0)}` : ''}` : null}
            sub2={gridStateLabel || null} sub2Class="text-[#7BB8D4]"
            pct={epsV > 0 ? Math.min(95, (epsV / 230) * 82.5) : 0} color="#7BB8D4" active={channel === 'grid'} onClick={() => setChannel('grid')}
          />
          <div className="min-h-[22px] mt-1.5 text-[10px] font-label text-on-variant/70" />
        </div>

        <div className="flex flex-col items-center min-w-0">
          <DialTab
            channel="thermal" label={t('diag.thermal')} value={live ? fmtFixed(tInner, 1) : '—'} unit="°C"
            sub1={live ? `R1 ${fmtFixed(r1, 1)}° · R2 ${fmtFixed(r2, 1)}°` : null}
            sub2={live ? thermalState : null} sub2Class="text-[#E2C285]/90"
            pct={live ? Math.min(100, (tInner / 70) * 100) : 0} color="#E2C285" active={channel === 'thermal'} onClick={() => setChannel('thermal')}
          />
          <div className="min-h-[22px] mt-1.5 text-[10px] font-label text-on-variant/70 max-w-full truncate">{live && channel === 'thermal' ? thermalState : ''}</div>
        </div>
      </div>

      {/* Waveform + bottom channel KPIs */}
      <div className="w-full mt-5 lg:mt-7">
        <ChannelWaveform
          channel={channel} series={series} stats={s} loading={q.isLoading}
          rangeDays={rangeDays} range={range}
        />
      </div>

      <div className="w-full mt-auto pt-5 lg:pt-6 grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6 items-start shrink-0">
        {kpis.map((k, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <span className="micro-label">{k.label}</span>
            <div className={`font-display text-[26px] sm:text-[28px] lg:text-[32px] 2xl:text-[38px] font-semibold tabular-nums leading-none ${k.accent || 'text-on-surface'}`}>{k.val}</div>
            <span className="font-label text-[11px] lg:text-[12px] text-on-variant/80 tabular-nums mt-0.5 whitespace-nowrap">{k.sub}</span>
          </div>
        ))}
      </div>

      {/* Mobile battery modules sheet */}
      {batOpen && q.data?.batteryHealth && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-center justify-center px-4 bg-[#1E242C]/60 backdrop-blur-sm" onClick={() => setBatOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[360px] page-enter">
            <BatteryModulesCard health={q.data.batteryHealth} onClose={() => setBatOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
