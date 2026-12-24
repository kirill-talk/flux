import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import PeriodControls from '../../shared/ui/PeriodControls.jsx';
import LockedFeature from '../../shared/ui/LockedFeature.jsx';
import PowerSourceTimeline from './components/PowerSourceTimeline.jsx';
import { useFluxStore } from '../../app/FluxContext.jsx';
import { useSeriesQuery, usePublicLive, useNow } from '../../shared/hooks/useFluxQueries.js';
import { getPeriodRange, todayLocalStr } from '../../shared/utils/period.js';
import { fmtShortDur, fmtHMS, timeHM, fmtDurationSmart } from '../../shared/utils/format.js';

export default function UptimePage() {
  const { isAuthenticated, t, lang } = useFluxStore();
  const [date, setDate] = useState(todayLocalStr);
  const [mode, setMode] = useState('1d');
  const [custom, setCustom] = useState(() => ({ start: todayLocalStr(), end: todayLocalStr() }));
  const [srcFilter, setSrcFilter] = useState('all');
  const [hideShort, setHideShort] = useState(true);
  const [page, setPage] = useState(1);

  const range = useMemo(() => getPeriodRange(mode, date, custom), [mode, date, custom]);
  const rangeDays = Math.max(1, Math.round((Date.parse(range.to) - Date.parse(range.from)) / 86400000) + 1);
  const q = useSeriesQuery('uptime', range, isAuthenticated);
  const pubLive = usePublicLive();
  const now = useNow(1000);

  const d = q.data || {};
  const intervals = d.intervals || [];
  const filtered = useMemo(() => {
    const newestFirst = [...intervals].reverse();
    return newestFirst.filter((iv) => {
      if (srcFilter !== 'all' && iv.mode !== srcFilter) return false;
      if (hideShort && iv.durationSec < 300) return false;
      return true;
    });
  }, [intervals, srcFilter, hideShort]);

  const perPage = 5;
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, pages);
  const shown = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  if (!isAuthenticated) return <LockedFeature />;

  const cs = d.currentStreak;
  const streakSec = cs ? cs.durationSec + Math.max(0, Math.floor((now - q.dataUpdatedAt) / 1000)) : 0;
  const onBatStreak = cs?.mode === 'battery';
  const remSec = pubLive.data?.estimatedRuntimeSec;

  return (
    <div className="flex-1 flex flex-col w-full max-w-[1440px] mx-auto px-4 lg:px-9 py-3 lg:py-5 gap-4 lg:gap-6">
      <PeriodControls
        date={date} onDateChange={setDate} periodMode={mode} onPeriodMode={setMode}
        customRange={custom} onCustomRange={setCustom} rightText={mode === '1d' ? '24h Window' : `${range.from} – ${range.to}`} lang={lang}
      />

      <div className="pt-1">
        <PowerSourceTimeline data={d} rangeDays={rangeDays} t={t} />
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
        <Kpi label={t('uptime.onGrid')}>
          <Val accent="text-ice">{fmtShortDur(d.totalGridSec)}</Val>
          <Sub>{d.gridSharePct ?? 0}% · Import {(d.totalGridImportKwh ?? 0).toFixed(1)} kWh</Sub>
        </Kpi>
        <Kpi label={t('uptime.onBattery')}>
          <Val accent="text-champagne">{fmtShortDur(d.totalBatterySec)}</Val>
          <Sub>{d.batterySharePct ?? 0}% · Discharge {(d.totalBatteryDischargeKwh ?? 0).toFixed(2)} kWh</Sub>
        </Kpi>
        <Kpi label={t('uptime.gridOutages')}>
          <div className="flex items-baseline gap-2.5">
            <Val>{d.outagesCount ?? 0}</Val>
            <span className="text-xs font-mono text-on-variant tabular">{d.significantOutagesCount ?? 0} ≥ 5m</span>
          </div>
          <Sub>Longest: {fmtShortDur(d.longestBatterySec)}</Sub>
        </Kpi>
        <Kpi label={t('uptime.currentStreak')}>
          <Val accent={onBatStreak ? 'text-champagne' : ''}>{fmtHMS(streakSec)}</Val>
          <div className="text-[11px] font-mono text-on-variant mt-1.5 flex items-center gap-1.5 tabular">
            <span className={`w-1.5 h-1.5 rounded-full ${onBatStreak ? 'bg-champagne' : 'bg-ice'}`} />
            {onBatStreak ? t('uptime.onBattery') : t('uptime.onGrid')}
            {onBatStreak && remSec ? ` · Rem. ${fmtDurationSmart(remSec, lang)}` : ''}
          </div>
        </Kpi>
      </div>

      {/* Switching log */}
      <div className="flex-1 flex flex-col mt-1">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="micro-label">
            {t('uptime.switchingLog')} <span className="text-on-variant/70 ml-1 normal-case tracking-normal font-normal">{shown.length ? `${filtered.length} intervals` : ''}</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <div className="flex items-center gap-3 text-on-variant">
              {['all', 'battery', 'grid'].map((k) => (
                <button key={k} type="button" onClick={() => { setSrcFilter(k); setPage(1); }} className={srcFilter === k ? 'text-on-surface font-medium' : 'hover:text-on-surface'}>
                  {k === 'all' ? t('uptime.all') : k === 'battery' ? 'Battery' : 'Grid'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => { setHideShort((v) => !v); setPage(1); }}
              className={`glass-pill rounded-full px-3 py-1 inline-flex items-center gap-1.5 text-[11px] font-mono transition ${hideShort ? 'text-on-surface' : 'text-on-variant'}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${hideShort ? 'bg-sage' : 'bg-muted'}`} />
              {t('uptime.hideShort')}
            </button>
          </div>
        </div>

        <div className="hidden lg:block">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[9.5px] tracking-wider uppercase text-on-variant/80 border-b border-white/10">
                <th className="py-2 font-medium">Source</th><th className="py-2 font-medium">Interval</th><th className="py-2 font-medium">Duration</th>
                <th className="py-2 font-medium">SOC Δ</th><th className="py-2 font-medium">Load (avg / max)</th><th className="py-2 font-medium text-right">Energy</th>
              </tr>
            </thead>
            <tbody className="text-[12px] font-mono tabular">
              {shown.map((iv, i) => <DesktopRow key={`${iv.startTime}-${i}`} iv={iv} />)}
              {!shown.length && <tr><td colSpan={6} className="py-6 text-center text-on-variant font-sans text-xs">No intervals match filter</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="lg:hidden flex flex-col divide-y divide-white/[0.06]">
          {shown.map((iv, i) => (
            <div key={`m${i}`} className="py-3 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-on-surface flex items-center gap-2">
                  <span className={`w-1.5 h-1.5 rounded-full ${iv.mode === 'battery' ? 'bg-champagne' : 'bg-ice'}`} />
                  {iv.mode === 'battery' ? 'On Battery' : 'On Grid'}
                  <span className="text-on-variant font-mono font-normal text-[11px]">· {timeHM(iv.startTime)} – {timeHM(iv.endTime)}</span>
                </div>
                <div className="text-[11px] font-mono text-on-variant mt-1 tabular">
                  {iv.startSoc}% → {iv.endSoc}% <span className={iv.socDelta >= 0 ? 'text-sage' : 'text-coral'}>({iv.socDelta >= 0 ? '+' : ''}{iv.socDelta}%)</span>
                </div>
              </div>
              <div className="text-right font-mono tabular">
                <div className="text-xs text-on-surface">{fmtShortDur(iv.durationSec)}</div>
                <div className={`text-[11px] mt-1 ${iv.mode === 'battery' ? 'text-champagne' : 'text-sage'}`}>
                  {iv.mode === 'battery' ? `-${iv.batteryDischargeKwh.toFixed(2)}` : `+${iv.gridImportKwh.toFixed(2)}`} kWh
                </div>
              </div>
            </div>
          ))}
          {!shown.length && <div className="py-6 text-center text-xs text-on-variant">No intervals match filter</div>}
        </div>

        {pages > 1 && (
          <div className="mt-3 flex items-center justify-end gap-3 text-[11px] font-mono text-on-variant">
            <span>Page {safePage} of {pages}</span>
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)} className="p-1 disabled:opacity-30"><ChevronLeft size={14} /></button>
            <button type="button" disabled={safePage >= pages} onClick={() => setPage((p) => p + 1)} className="p-1 disabled:opacity-30"><ChevronRight size={14} /></button>
          </div>
        )}
      </div>
    </div>
  );
}

function DesktopRow({ iv }) {
  const maxDur = Math.max(1, iv.durationSec);
  const barW = Math.min(100, (iv.durationSec / (12 * 3600)) * 100);
  void maxDur;
  return (
    <tr className="border-b border-white/[0.05] hover:bg-white/[0.03] transition">
      <td className="py-3 font-sans text-xs text-on-surface">
        <span className={`inline-block w-1.5 h-1.5 rounded-full mr-2 ${iv.mode === 'battery' ? 'bg-champagne' : 'bg-ice'}`} />
        {iv.mode === 'battery' ? 'On Battery' : 'On Grid'}
      </td>
      <td className="py-3 text-on-variant">{timeHM(iv.startTime)} – {timeHM(iv.endTime)}</td>
      <td className="py-3 text-on-surface">
        {fmtShortDur(iv.durationSec)}
        <span className="inline-block align-middle ml-2 w-14 h-1 bg-white/5 rounded-full overflow-hidden">
          <span className={`block h-full rounded-full ${iv.mode === 'battery' ? 'bg-champagne' : 'bg-ice'}`} style={{ width: `${Math.max(4, barW)}%` }} />
        </span>
      </td>
      <td className="py-3 text-on-surface">{iv.startSoc}% → {iv.endSoc}% <span className={`ml-1 ${iv.socDelta >= 0 ? 'text-sage' : 'text-coral'}`}>{iv.socDelta >= 0 ? '+' : ''}{iv.socDelta}%</span></td>
      <td className="py-3 text-on-variant">{iv.avgLoadW} / {iv.maxLoadW} W</td>
      <td className="py-3 text-right text-on-surface">
        {iv.mode === 'battery' ? `-${iv.batteryDischargeKwh.toFixed(2)}` : `+${iv.gridImportKwh.toFixed(2)}`} kWh
      </td>
    </tr>
  );
}

function Kpi({ label, children }) {
  return <div><div className="micro-label mb-1.5">{label}</div>{children}</div>;
}
function Val({ children, accent = '' }) {
  return <div className={`text-[26px] lg:text-[30px] font-normal tracking-tight tabular leading-tight ${accent || 'text-on-surface'}`}>{children}</div>;
}
function Sub({ children }) {
  return <div className="text-[11px] font-mono text-on-variant mt-1.5 tabular">{children}</div>;
}
