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
  const rangeDays = Math.max(1, Math.round((Date.parse(`${range.to}T00:00:00`) - Date.parse(`${range.from}T00:00:00`)) / 86400000) + 1);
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

  const perPage = rangeDays > 1 ? 5 : 5;
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, pages);
  const shown = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  if (!isAuthenticated) return <LockedFeature />;

  const cs = d.currentStreak;
  const streakSec = cs ? cs.durationSec + Math.max(0, Math.floor((now - q.dataUpdatedAt) / 1000)) : 0;
  const onBatStreak = cs?.mode === 'battery';
  const remSec = pubLive.data?.estimatedRuntimeSec;
  const datePrefix = (iv) => rangeDays > 1 ? `${(iv.date || '').slice(8, 10)}.${(iv.date || '').slice(5, 7)} ` : '';

  return (
    <div className="flex-1 flex flex-col w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-12 xl:px-16 py-3 lg:pt-6 lg:pb-8 gap-4 lg:gap-6">
      <PeriodControls
        date={date} onDateChange={setDate} periodMode={mode} onPeriodMode={setMode}
        customRange={custom} onCustomRange={setCustom} rightText={mode === '1d' ? t('uptime.24hWindow') : `${range.from} – ${range.to}`} lang={lang}
      />

      <div className="pt-0.5 shrink-0">
        <PowerSourceTimeline data={d} rangeDays={rangeDays} t={t} />
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 sm:gap-x-8 gap-y-4 lg:gap-y-5 lg:gap-x-12 shrink-0">
        <Kpi label={t('uptime.onGrid')}>
          <Val accent="text-ice">{fmtShortDur(d.totalGridSec, lang)}</Val>
          <Sub><span>{d.gridSharePct ?? 0}%</span><span className="hidden sm:inline"> · {t('uptime.import')}</span><span className="sm:hidden"> · </span> {(d.totalGridImportKwh ?? 0).toFixed(1)} kWh</Sub>
        </Kpi>
        <Kpi label={t('uptime.onBattery')}>
          <Val accent="text-champagne">{fmtShortDur(d.totalBatterySec, lang)}</Val>
          <Sub>{d.batterySharePct ?? 0}% · {t('uptime.dischargeLabel')} {(d.totalBatteryDischargeKwh ?? 0).toFixed(2)} kWh</Sub>
        </Kpi>
        <Kpi label={t('uptime.gridOutages')}>
          <div className="flex items-baseline gap-2">
            <Val>{d.outagesCount ?? 0}</Val>
            <span className="text-[11px] sm:text-[14px] font-label text-on-variant/80 tabular whitespace-nowrap">{d.significantOutagesCount ?? 0} ≥ 5m</span>
          </div>
          <Sub>{t('uptime.longest')}: {fmtShortDur(d.longestBatterySec, lang)}</Sub>
        </Kpi>
        <Kpi label={t('uptime.currentStreak')}>
          <Val accent={onBatStreak ? 'text-champagne' : ''}>{fmtHMS(streakSec)}</Val>
          <div className="text-[10px] sm:text-[12px] font-label text-on-variant/80 mt-1.5 flex items-center gap-1.5 tabular whitespace-nowrap overflow-hidden">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${onBatStreak ? 'bg-champagne' : 'bg-ice'}`} />
            <span className="sm:hidden">{onBatStreak ? t('uptime.battery') : t('uptime.grid')}</span>
            <span className="hidden sm:inline">{onBatStreak ? t('uptime.onBattery') : t('uptime.onGrid')}</span>
            {onBatStreak && remSec ? ` · ~${fmtDurationSmart(remSec, lang)}` : ''}
          </div>
        </Kpi>
      </div>

      {/* Switching log */}
      <div className="flex-1 flex flex-col mt-1 min-h-0">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="font-label text-[10px] lg:text-[11px] uppercase tracking-[0.1em] text-on-variant whitespace-nowrap">
            {t('uptime.switchingLog')} <span className="text-on-variant/70 ml-1.5 normal-case tracking-normal font-normal tabular">{shown.length ? `${shown.length} ${t('uptime.of')} ${intervals.length}` : ''}</span>
          </div>
          <div className="flex items-center gap-3.5 text-[12px] font-label">
            <div className="hidden sm:flex items-center gap-4 text-on-variant">
              {['all', 'battery', 'grid'].map((k) => (
                <button key={k} type="button" onClick={() => { setSrcFilter(k); setPage(1); }} className={srcFilter === k ? 'text-on-surface font-medium' : 'hover:text-on-surface transition-colors'}>
                  {k === 'all' ? t('uptime.all') : k === 'battery' ? t('uptime.battery') : t('uptime.grid')}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => { setHideShort((v) => !v); setPage(1); }}
              className={`glass-pill rounded-full px-3 py-1.5 inline-flex items-center gap-1.5 text-[11px] font-mono transition ${hideShort ? 'text-on-surface' : 'text-on-variant'}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${hideShort ? 'bg-sage' : 'bg-muted'}`} />
              {t('uptime.hideShort')}
            </button>
          </div>
        </div>

        <div className="hidden lg:block">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[11px] font-label tracking-wider uppercase text-on-variant/85 border-b border-white/12">
                <th className="py-3 font-medium">{t('uptime.colSource')}</th><th className="py-3 font-medium">{t('uptime.colInterval')}</th><th className="py-3 font-medium">{t('uptime.colDuration')}</th>
                <th className="py-3 font-medium">SOC Δ</th><th className="py-3 font-medium">{t('uptime.colLoad')}</th><th className="py-3 font-medium text-right">{t('uptime.colEnergy')}</th>
              </tr>
            </thead>
            <tbody className="text-[14px] font-mono tabular">
              {shown.map((iv, i) => <DesktopRow key={`${iv.startTime}-${i}`} iv={iv} t={t} lang={lang} datePrefix={datePrefix(iv)} />)}
              {!shown.length && <tr><td colSpan={6} className="py-8 text-center text-on-variant text-sm">{t('uptime.noIntervals')}</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="lg:hidden flex flex-col divide-y divide-white/[0.07] border-t border-white/[0.1]">
          {shown.map((iv, i) => (
            <div key={`m${i}`} className="py-2 flex flex-col gap-0.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 text-[12.5px] font-medium text-on-surface truncate">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${iv.mode === 'battery' ? 'bg-champagne' : 'bg-ice'}`} />
                  <span className={`${iv.mode === 'battery' ? 'text-champagne' : 'text-ice'} whitespace-nowrap`}>{iv.mode === 'battery' ? t('uptime.onBattery') : t('uptime.onGrid')}</span>
                  <span className="text-white/20 font-normal">·</span>
                  <span className="text-on-variant font-mono font-normal text-[11px] tabular whitespace-nowrap">{datePrefix(iv)}{timeHM(iv.startTime)} – {timeHM(iv.endTime)}</span>
                </div>
                <span className="font-mono text-[12.5px] font-semibold text-on-surface tabular whitespace-nowrap">{fmtShortDur(iv.durationSec, lang)}</span>
              </div>
              <div className="flex items-center justify-between pl-3.5 font-mono text-[11px] text-on-variant tabular">
                <span>{iv.startSoc}% → {iv.endSoc}% <span className={iv.socDelta >= 0 ? 'text-sage' : 'text-coral'}>({iv.socDelta >= 0 ? '+' : ''}{iv.socDelta}%)</span></span>
                <span className={iv.mode === 'battery' ? 'text-on-variant' : 'text-sage/90'}>
                  {iv.mode === 'battery' ? `−${iv.batteryDischargeKwh.toFixed(2)}` : `+${iv.gridImportKwh.toFixed(2)}`} kWh
                </span>
              </div>
            </div>
          ))}
          {!shown.length && <div className="py-6 text-center text-xs text-on-variant">{t('uptime.noIntervals')}</div>}
        </div>

        {pages > 1 && (
          <div className="mt-3 flex items-center justify-end gap-3 text-[11px] font-mono text-on-variant">
            <span>{t('uptime.page')} {safePage} {t('uptime.of')} {pages}</span>
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)} className="p-1 disabled:opacity-30"><ChevronLeft size={14} /></button>
            <button type="button" disabled={safePage >= pages} onClick={() => setPage((p) => p + 1)} className="p-1 disabled:opacity-30"><ChevronRight size={14} /></button>
          </div>
        )}
      </div>
    </div>
  );
}

function DesktopRow({ iv, t, lang, datePrefix }) {
  const barW = Math.min(100, (iv.durationSec / (12 * 3600)) * 100);
  return (
    <tr className="border-b border-white/[0.06] hover:bg-white/[0.035] transition-colors duration-state-change">
      <td className="py-4 font-label text-[13.5px] font-medium text-on-surface whitespace-nowrap">
        <span className={`inline-block w-2 h-2 rounded-full mr-2.5 ${iv.mode === 'battery' ? 'bg-champagne' : 'bg-ice'}`} />
        {iv.mode === 'battery' ? t('uptime.onBattery') : t('uptime.onGrid')}
      </td>
      <td className="py-4 text-on-variant text-[14px] whitespace-nowrap">{datePrefix}{timeHM(iv.startTime)} – {timeHM(iv.endTime)}</td>
      <td className="py-4 text-on-surface whitespace-nowrap">
        {fmtShortDur(iv.durationSec, lang)}
        <span className="inline-block align-middle ml-3 w-16 h-1.5 bg-white/5 rounded-full overflow-hidden">
          <span className={`block h-full rounded-full transition-all duration-500 ${iv.mode === 'battery' ? 'bg-champagne' : 'bg-ice'}`} style={{ width: `${Math.max(5, barW)}%` }} />
        </span>
      </td>
      <td className="py-4 text-on-surface whitespace-nowrap">{iv.startSoc}% → {iv.endSoc}% <span className={`ml-1.5 ${iv.socDelta >= 0 ? 'text-sage' : 'text-coral'}`}>{iv.socDelta >= 0 ? '+' : ''}{iv.socDelta}%</span></td>
      <td className="py-4 text-on-variant whitespace-nowrap">{iv.avgLoadW} / {iv.maxLoadW} W</td>
      <td className={`py-4 text-right font-medium whitespace-nowrap ${iv.mode === 'battery' ? 'text-champagne' : 'text-sage'}`}>
        {iv.mode === 'battery' ? `−${iv.batteryDischargeKwh.toFixed(2)}` : `+${iv.gridImportKwh.toFixed(2)}`} kWh
      </td>
    </tr>
  );
}

function Kpi({ label, children }) {
  return <div className="flex flex-col gap-1"><div className="font-label text-[10px] lg:text-[11.5px] uppercase tracking-[0.08em] text-on-variant mb-0.5">{label}</div>{children}</div>;
}
function Val({ children, accent = '' }) {
  return <div className={`font-display text-[23px] sm:text-[28px] lg:text-[32px] 2xl:text-[38px] font-semibold tracking-tight tabular leading-none whitespace-nowrap ${accent || 'text-on-surface'}`}>{children}</div>;
}
function Sub({ children }) {
  return <div className="text-[10px] sm:text-[11.5px] lg:text-[12px] font-label text-on-variant/80 mt-1 tabular whitespace-nowrap">{children}</div>;
}
