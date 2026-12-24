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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 sm:gap-x-8 gap-y-4 lg:gap-x-12 items-start shrink-0">
        <Kpi label={t('uptime.onGrid')}>
          <Val accent="text-[#7BB8D4]">{fmtShortDur(d.totalGridSec, lang)}</Val>
          <Sub><span>{d.gridSharePct ?? 0}%</span><span className="hidden sm:inline"> · {t('uptime.import')}</span><span className="sm:hidden"> · </span> {(d.totalGridImportKwh ?? 0).toFixed(1)} kWh</Sub>
        </Kpi>
        <Kpi label={t('uptime.onBattery')}>
          <Val accent="text-[#E2C285]">{fmtShortDur(d.totalBatterySec, lang)}</Val>
          <Sub>{d.batterySharePct ?? 0}% · {t('uptime.dischargeLabel')} {(d.totalBatteryDischargeKwh ?? 0).toFixed(2)} kWh</Sub>
        </Kpi>
        <Kpi label={t('uptime.gridOutages')}>
          <Val>{d.outagesCount ?? 0}<span className="text-[14px] lg:text-[16px] font-normal text-[#BAC4D0]/80 ml-1.5 tabular-nums">{d.significantOutagesCount ?? 0} ≥ 5m</span></Val>
          <Sub>{t('uptime.longest')}: {fmtShortDur(d.longestBatterySec, lang)}</Sub>
        </Kpi>
        <Kpi label={t('uptime.currentStreak')}>
          <Val accent={onBatStreak ? 'text-[#E2C285]' : 'text-[#7BB8D4]'}>{fmtHMS(streakSec)}</Val>
          <div className="text-[10px] sm:text-[11.5px] lg:text-[12px] font-label text-[#BAC4D0]/80 mt-0.5 flex items-center gap-1.5 tabular-nums whitespace-nowrap overflow-hidden">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${onBatStreak ? 'bg-[#E2C285]' : 'bg-[#7BB8D4]'}`} />
            <span className="sm:hidden">{onBatStreak ? t('uptime.battery') : t('uptime.grid')}</span>
            <span className="hidden sm:inline">{onBatStreak ? t('uptime.onBattery') : t('uptime.onGrid')}</span>
            {onBatStreak && remSec ? ` · ${t('uptime.remShort')} ~${fmtDurationSmart(remSec, lang)}` : ''}
          </div>
        </Kpi>
      </div>

      {/* Switching log */}
      <div className="flex-1 flex flex-col mt-1 min-h-0">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 whitespace-nowrap">
            <span className="font-label text-[10px] lg:text-[12px] leading-4 font-medium uppercase tracking-[0.08em] text-[#BAC4D0]">{t('uptime.switchingLog')}</span>
            <span className="font-label text-[10px] lg:text-[12px] text-[#BAC4D0]/70 tabular-nums">{shown.length ? `${shown.length} ${t('uptime.of')} ${intervals.length}` : ''}</span>
          </div>
          <div className="flex items-center gap-4 font-label">
            <div className="hidden sm:flex items-center gap-3 text-[12px] text-[#BAC4D0]/75">
              {['all', 'battery', 'grid'].map((k) => (
                <button key={k} type="button" onClick={() => { setSrcFilter(k); setPage(1); }} className={srcFilter === k ? 'text-[#F1F5F9] font-medium' : 'hover:text-[#F1F5F9] transition-colors'}>
                  {k === 'all' ? t('uptime.all') : k === 'battery' ? t('uptime.battery') : t('uptime.grid')}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => { setHideShort((v) => !v); setPage(1); }}
              className={`glass-pill rounded-full px-2.5 py-0.5 inline-flex items-center gap-1.5 font-label text-[11px] leading-4 transition ${hideShort ? 'text-[#F1F5F9]' : 'text-[#BAC4D0]'}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${hideShort ? 'bg-[#F1F5F9]' : 'bg-[#8E9AAF]'}`} />
              {t('uptime.hideShort')}
            </button>
          </div>
        </div>

        <div className="hidden lg:block">
          <div className="grid grid-cols-[1.2fr_1.15fr_1.35fr_1.35fr_1.2fr_1.15fr] items-center pb-2 border-b border-[#F1F5F9]/10 font-label text-[10px] uppercase tracking-[0.08em] text-[#BAC4D0]/75">
            <span>{t('uptime.colSource')}</span><span>{t('uptime.colInterval')}</span><span>{t('uptime.colDuration')}</span>
            <span>SOC Δ</span><span>{t('uptime.colLoad')}</span><span className="text-right">{t('uptime.colEnergy')}</span>
          </div>
          <div className="flex flex-col font-label text-[12.5px] tabular-nums">
            {shown.map((iv, i) => <DesktopRow key={`${iv.startTime}-${i}`} iv={iv} t={t} lang={lang} datePrefix={datePrefix(iv)} />)}
            {!shown.length && <div className="py-8 text-center text-[#BAC4D0] text-sm">{t('uptime.noIntervals')}</div>}
          </div>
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

const GRID_ROW_COLS = 'grid-cols-[1.2fr_1.15fr_1.35fr_1.35fr_1.2fr_1.15fr]';

function DesktopRow({ iv, t, lang, datePrefix }) {
  const isBat = iv.mode === 'battery';
  const colHex = isBat ? '#E2C285' : '#7BB8D4';
  const barPx = Math.max(10, Math.min(110, Math.round((iv.durationSec / 3600) * 11)));
  const chg = iv.batteryChargeKwh || 0;
  const chgStr = chg === 0 ? '0' : chg.toFixed(2);
  const energyText = isBat ? `−${(iv.batteryDischargeKwh || 0).toFixed(2)} kWh` : `+${chgStr} / ${(iv.gridImportKwh || 0).toFixed(2)} kWh`;
  const deltaColor = iv.socDelta > 0 ? 'text-[#66B89A]' : iv.socDelta < 0 ? 'text-[#D48C7B]' : 'text-[#BAC4D0]';
  return (
    <div className={`grid ${GRID_ROW_COLS} items-center py-2.5 border-b border-[#F1F5F9]/[0.06] hover:bg-white/[0.025] transition-colors`}>
      <span className="inline-flex items-center gap-2 text-[#F1F5F9] font-medium whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: colHex }} />
        <span>{isBat ? t('uptime.onBattery') : t('uptime.onGrid')}</span>
      </span>
      <span className="text-[#BAC4D0] whitespace-nowrap">{datePrefix}{timeHM(iv.startTime)} – {timeHM(iv.endTime)}</span>
      <div className="flex items-center gap-2.5 whitespace-nowrap">
        <span className="text-[#F1F5F9] min-w-12">{fmtShortDur(iv.durationSec, lang)}</span>
        <span className="h-[3px] rounded-full transition-all duration-500" style={{ width: `${barPx}px`, background: colHex, opacity: 0.9 }} />
      </div>
      <div className="flex items-center gap-2 whitespace-nowrap">
        <span className="text-[#BAC4D0]">{iv.startSoc}% → {iv.endSoc}%</span>
        <span className={`font-medium ${deltaColor}`}>{iv.socDelta > 0 ? '+' : ''}{iv.socDelta}%</span>
      </div>
      <span className="text-[#BAC4D0] whitespace-nowrap">{iv.avgLoadW} / {iv.maxLoadW} W</span>
      <span className="text-right text-[#F1F5F9] whitespace-nowrap">{energyText}</span>
    </div>
  );
}

function Kpi({ label, children }) {
  return <div className="flex flex-col gap-1 lg:gap-1.5"><div className="font-label text-[10px] lg:text-[12px] leading-4 font-medium uppercase tracking-[0.07em] text-[#BAC4D0]">{label}</div>{children}</div>;
}
function Val({ children, accent = '' }) {
  return <div className={`font-display text-[23px] sm:text-[28px] lg:text-[32px] font-semibold leading-none tabular-nums whitespace-nowrap ${accent || 'text-[#F1F5F9]'}`}>{children}</div>;
}
function Sub({ children }) {
  return <div className="text-[10px] sm:text-[11.5px] lg:text-[12px] leading-4 font-label text-[#BAC4D0]/80 mt-0.5 tabular-nums whitespace-nowrap">{children}</div>;
}
