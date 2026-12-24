import React, { useState, useMemo } from 'react';
import { Info } from 'lucide-react';
import PeriodControls from '../../shared/ui/PeriodControls.jsx';
import LockedFeature from '../../shared/ui/LockedFeature.jsx';
import DialTab from './components/DialTab.jsx';
import ChannelWaveform from './components/ChannelWaveform.jsx';
import BatteryModulesCard from './components/BatteryModulesCard.jsx';
import BatteryPackStrip from './components/BatteryPackStrip.jsx';
import DiagnosticsKpis from './components/DiagnosticsKpis.jsx';
import { useFluxStore } from '../../app/FluxContext.jsx';
import { useSeriesQuery, useProtectedLive } from '../../shared/hooks/useFluxQueries.js';
import { getPeriodRange, todayLocalStr } from '../../shared/utils/period.js';
import { fmtFixed } from '../../shared/utils/format.js';

export default function DiagnosticsPage() {
  const { isAuthenticated, t, lang } = useFluxStore();
  const [date, setDate] = useState(todayLocalStr);
  const [mode, setMode] = useState('1d');
  const [custom, setCustom] = useState(() => ({ start: todayLocalStr(), end: todayLocalStr() }));
  const [channel, setChannel] = useState('grid');
  const [batOpen, setBatOpen] = useState(false);

  const range = useMemo(() => getPeriodRange(mode, date, custom), [mode, date, custom]);
  const rangeDays = Math.max(1, Math.round((Date.parse(`${range.to}T00:00:00`) - Date.parse(`${range.from}T00:00:00`)) / 86400000) + 1);
  const q = useSeriesQuery(channel, range, isAuthenticated);
  const liveQ = useProtectedLive(isAuthenticated);

  const s = q.data?.stats || {};
  const series = q.data?.series || [];
  const live = liveQ.data || null;
  const health = q.data?.batteryHealth || null;

  const vBat = live?.vBat ?? 0;
  const soc = live?.soc ?? 0;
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

  const modules = health?.modules || [];
  const underSec = s.underVoltageSec || 0;
  const underStr = `${Math.floor(underSec / 60)}m ${underSec % 60}s`;

  const kpis = useMemo(() => {
    if (channel === 'bms') {
      const socs = series.map((p) => p.soc).filter((v) => Number.isFinite(v) && v > 0);
      const curs = series.map((p) => p.currentA || 0);
      const minS = socs.length ? Math.min(...socs) : null;
      const maxS = socs.length ? Math.max(...socs) : null;
      const maxChg = curs.length ? Math.max(...curs) : 0;
      return [
        { label: t('diag.packVoltage'), val: live ? `${fmtFixed(vBat, 1)} V` : '—', accent: 'text-sage', sub: t('diag.balanced'), subShort: '16S LiFePO4' },
        { label: t('diag.soc'), val: live ? `${Math.round(soc)}%` : '—', sub: minS !== null ? `${t('diag.minAt')} ${minS}% · ${t('diag.maxWord')} ${maxS}%` : '—', subShort: minS !== null ? `${minS}% – ${maxS}%` : '—' },
        { label: t('diag.bmsCurrent'), val: live ? `${iBat > 0 ? '+' : ''}${fmtFixed(iBat, 1)} A` : '—', sub: `${t('diag.chargePeak')} +${Math.max(0, maxChg).toFixed(1)} A`, subShort: `+${Math.max(0, maxChg).toFixed(1)} A ${t('metric.chg')}` },
        { label: t('diag.bmsTemp'), val: tBat !== undefined ? `${fmtFixed(tBat, 1)}°C` : '—', accent: 'text-sage', sub: batTempState || t('diag.optimal') },
      ];
    }
    if (channel === 'thermal') {
      const r2s = series.map((p) => p.r2).filter((v) => Number.isFinite(v));
      const maxR2 = r2s.length ? Math.max(...r2s).toFixed(1) : (r2 ? fmtFixed(r2, 1) : '—');
      const margin = live ? (45 - tInner) : null;
      return [
        { label: t('diag.inverterCore'), val: live ? `${fmtFixed(tInner, 1)}°C` : '—', accent: 'text-champagne', sub: t('diag.nominalUnder45'), subShort: '< 45°C' },
        { label: t('diag.heatsinkR1R2'), val: live ? `${fmtFixed(r1, 1)} / ${fmtFixed(r2, 1)}°` : '—', sub: `${t('diag.r2Short')} ${t('diag.peakWord')} ${maxR2}°C`, subShort: `R2 ${t('diag.peakWord')} ${maxR2}°` },
        { label: t('diag.batteryTemp'), val: tBat !== undefined ? `${fmtFixed(tBat, 1)}°C` : '—', sub: batTempState || t('diag.optimal') },
        { label: t('diag.thermalMargin'), val: margin !== null ? `+${margin.toFixed(1)}°C` : '—', accent: 'text-sage', sub: t('diag.safeOperating'), subShort: '45°C Δ' },
      ];
    }
    return [
      { label: t('diag.avgVoltage'), val: s.avgVoltage ? `${fmtFixed(s.avgVoltage, 1)} V` : '—', accent: 'text-ice', sub: `${t('diag.nominal')} ${s.nominalV || 230} V · ${s.deviationPct !== null && s.deviationPct !== undefined ? `${s.deviationPct > 0 ? '+' : ''}${s.deviationPct}%` : '—'}`, subShort: `230 V · ${s.deviationPct !== null && s.deviationPct !== undefined ? `${s.deviationPct > 0 ? '+' : ''}${s.deviationPct}%` : '—'}` },
      { label: t('diag.minMax'), labelShort: t('diag.minMax'), val: s.minV && s.maxV ? `${fmtFixed(s.minV, 0)} / ${fmtFixed(s.maxV, 0)} V` : '—', sub: `${t('diag.minAt')} ${s.minAt || '—'} · ${t('diag.maxAt')} ${s.maxAt || '—'}`, subShort: `${s.minAt || '—'} / ${s.maxAt || '—'}` },
      { label: t('diag.frequency'), val: s.freqAvg ? `${fmtFixed(s.freqAvg, 1)} Hz` : (live ? `${fmtFixed(epsF, 1)} Hz` : '—'), sub: `${t('diag.drift')} ±${s.freqDrift ?? 0} Hz · ${s.freqDrift !== undefined && s.freqDrift < 0.1 ? t('diag.stable') : t('diag.variable')}`, subShort: `±${s.freqDrift ?? 0} Hz · ${s.freqDrift !== undefined && s.freqDrift < 0.1 ? t('diag.stable') : t('diag.variable')}` },
      { label: t('diag.underVoltage'), val: s.avgVoltage !== undefined ? underStr : '—', accent: 'text-champagne', sub: `${t('diag.eventsUnder')} < 210 V: ${s.underVoltageEvents ?? 0}`, subShort: `< 210 V: ${s.underVoltageEvents ?? 0}` },
    ];
  }, [channel, series, s, live, vBat, soc, iBat, tBat, tInner, r1, r2, epsF, underStr, batTempState, t]);

  if (!isAuthenticated) return <LockedFeature />;

  const dials = [
    {
      channel: 'bms', label: t('diag.battery'), shortLabel: t('diag.batteryShort'),
      value: live ? fmtFixed(vBat, 1) : '—', unit: 'V',
      sub1: live ? `SOC ${Math.round(soc)}% · ${iBat} A` : null,
      sub2: live && tBat !== undefined ? `${fmtFixed(tBat, 1)}°C · ${batTempState}` : null,
      sub2Class: 'text-[#66B89A]/90', mobileSub: `${Math.round(soc)}%`, mobileSubClass: 'text-[#66B89A]',
      pct: soc, color: '#66B89A', active: channel === 'bms', onClick: () => setChannel('bms'),
    },
    {
      channel: 'grid', label: t('diag.grid'), shortLabel: t('diag.gridShort'),
      value: live ? (epsV > 0 ? fmtFixed(epsV, 1) : '0') : '—', unit: 'V',
      sub1: live ? `${fmtFixed(epsF, 1)} Hz${channel === 'grid' && s.minV ? ` · ${t('diag.minShort')} ${fmtFixed(s.minV, 0)}` : ''}` : null,
      sub2: gridStateLabel || null, sub2Class: 'text-[#7BB8D4]',
      mobileSub: live ? `${fmtFixed(epsF, 1)} Hz` : '—', mobileSubClass: 'text-[#A4B0BF]',
      pct: epsV > 0 ? Math.min(95, (epsV / 230) * 82.5) : 0, color: '#7BB8D4', active: channel === 'grid', onClick: () => setChannel('grid'),
    },
    {
      channel: 'thermal', label: t('diag.thermal'), shortLabel: t('diag.thermalShort'),
      value: live ? fmtFixed(tInner, 1) : '—', unit: '°C',
      sub1: live ? `R1 ${fmtFixed(r1, 1)}° · R2 ${fmtFixed(r2, 1)}°` : null,
      sub2: live ? thermalState : null, sub2Class: 'text-[#E2C285]/90',
      mobileSub: `R2 ${fmtFixed(r2, 1)}°`, mobileSubClass: 'text-[#D48C7B]',
      pct: live ? Math.min(100, (tInner / 70) * 100) : 0, color: '#E2C285', active: channel === 'thermal', onClick: () => setChannel('thermal'),
    },
  ];

  // Continuous line from bottom of the active ring straight to the waveform hairline
  const connector = (d, h, overlap = 10) => d.active && (
    <span
      className="pointer-events-none absolute left-1/2 -translate-x-1/2 w-[1.5px] z-0 transition-all duration-300"
      style={{ top: `calc(100% - ${overlap}px)`, height: h, background: `linear-gradient(180deg, ${d.color}F2 0%, ${d.color}B3 65%, ${d.color}80 100%)`, boxShadow: `0 0 8px ${d.color}40` }}
    />
  );

  const waveformProps = {
    channel, series, stats: s, loading: q.isLoading, rangeDays,
    rangeStartTs: q.data?.rangeStartTs, rangeEndTs: q.data?.rangeEndTs, tzOffset: q.data?.tzOffsetMinutes || 120,
  };

  return (
    <div className="flex-1 flex flex-col w-full max-w-[1920px] mx-auto">
      {/* Desktop Diagnostics */}
      <div className="hidden lg:flex flex-1 flex-col px-12 xl:px-16 py-5 gap-0 min-h-[calc(100dvh-52px)]">
        <PeriodControls
          date={date} onDateChange={setDate} periodMode={mode} onPeriodMode={setMode}
          customRange={custom} onCustomRange={setCustom}
          rightText={mode === '1d' ? t('uptime.24hWindow') : `${range.from} – ${range.to}`} lang={lang}
        />

        <div className="relative w-full mt-7 flex items-start justify-between px-[96px] xl:px-[130px] shrink-0" role="tablist" aria-label={t('nav.diagnostics')}>
          {dials.map((d, i) => (
            <div key={d.channel} className="relative flex flex-col items-center min-w-0">
              <div className="relative">
                <DialTab {...d} />
                {connector(d, 66, 8)}
              </div>
              {i === 0 ? (
                <div className="mt-1.5 h-[22px] relative z-10 flex items-center">
                  {modules.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setBatOpen((v) => !v)}
                      aria-expanded={batOpen}
                      title={t('diag.batteryCyclesHint')}
                      className="h-[22px] px-2.5 rounded-full bg-[#2B313A]/95 border border-white/10 inline-flex items-center justify-center gap-1.5 font-label text-[10.5px] text-on-variant hover:text-on-surface tabular-nums whitespace-nowrap transition-colors"
                    >
                      <span>{modules.map((m) => `${m.id}: ${m.cycles}`).join(' · ')}</span>
                      <Info size={11} className="shrink-0 text-champagne/80" />
                    </button>
                  )}
                </div>
              ) : <div className="mt-1.5 h-[22px]" />}

              {i === 0 && batOpen && health && (
                <div className="absolute left-1/2 -translate-x-1/2 top-[calc(100%+36px)] z-30 page-enter">
                  <BatteryModulesCard health={health} onClose={() => setBatOpen(false)} />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="w-full mt-[28px]">
          <ChannelWaveform {...waveformProps} />
        </div>

        <DiagnosticsKpis kpis={kpis} />
      </div>

      {/* Mobile Diagnostics — matches Stitch Mobile Diagnostics PWA layout */}
      <div className="lg:hidden flex-1 flex flex-col px-6 pt-3 pb-1 min-h-[calc(100dvh-132px)]">
        <PeriodControls
          date={date} onDateChange={setDate} periodMode={mode} onPeriodMode={setMode}
          customRange={custom} onCustomRange={setCustom}
          rightText={mode === '1d' ? t('uptime.24hWindow') : `${range.from} – ${range.to}`} lang={lang}
        />

        <div className="relative w-full mt-3.5 flex items-start justify-between shrink-0" role="tablist" aria-label={t('nav.diagnostics')}>
          {dials.map((d) => (
            <div key={d.channel} className="relative flex flex-col items-center">
              <DialTab {...d} label={d.shortLabel} compact />
              {connector(d, 28, 6)}
            </div>
          ))}
        </div>

        <div className="w-full mt-[22px]">
          <ChannelWaveform {...waveformProps} />
        </div>

        <div className="mt-auto pt-3.5 pb-3.5 shrink-0">
          <BatteryPackStrip health={health} onInfo={() => setBatOpen(true)} />
        </div>

        <DiagnosticsKpis kpis={kpis} compact />

        {batOpen && health && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-[#1E242C]/60 backdrop-blur-sm" onClick={() => setBatOpen(false)}>
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[360px] page-enter">
              <BatteryModulesCard health={health} onClose={() => setBatOpen(false)} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
