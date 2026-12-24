import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Calendar, Search, Download } from 'lucide-react';
import LockedFeature from '../../shared/ui/LockedFeature.jsx';
import StreamTable from './components/StreamTable.jsx';
import RecordInspector, { isBatteryModeRow, rowModeLabel } from './components/RecordInspector.jsx';
import LogsTableView from './components/LogsTableView.jsx';
import MobileLogDetail from './components/MobileLogDetail.jsx';
import { useFluxStore } from '../../app/FluxContext.jsx';
import { useTableQuery } from '../../shared/hooks/useFluxQueries.js';
import { shiftDate, todayLocalStr } from '../../shared/utils/period.js';
import { fmtDateHuman, fmtInt, timeHM } from '../../shared/utils/format.js';
import { downloadCsvFile } from '../../shared/api/client.js';
import { PARAM_META, formatParamValue, searchParamMeta } from '../../../../shared/params/paramMeta.js';

const ROWS_PER_PAGE = 14;

export default function LogsPage() {
  const { isAuthenticated, session, t, lang } = useFluxStore();
  const isGuest = session?.role === 'viewer';
  const [date, setDate] = useState(todayLocalStr);
  const [viewMode, setViewMode] = useState('stream');
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [allExpanded, setAllExpanded] = useState(false);
  const [selectedTime, setSelectedTime] = useState(null);
  const [detailFilterInit, setDetailFilterInit] = useState('');
  const [csvBusy, setCsvBusy] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const q = useTableQuery({ date, page, rows: ROWS_PER_PAGE }, isAuthenticated && !isGuest);
  const rows = useMemo(() => q.data?.rows || [], [q.data]);
  const total = q.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / ROWS_PER_PAGE));
  const detailTime = searchParams.get('t');

  useEffect(() => { setPage(1); }, [date]);
  useEffect(() => {
    if (viewMode === 'stream' && rows.length) {
      if (!selectedTime || !rows.some((r) => r.time === selectedTime)) setSelectedTime(rows[0].time);
    }
  }, [rows, viewMode, selectedTime]);

  if (!isAuthenticated) return <LockedFeature />;
  if (isGuest) {
    return <LockedFeature title={t('common.guestLogsTitle')} text={t('common.guestLogsHint')} />;
  }

  const selectedRecord = rows.find((r) => r.time === selectedTime) || rows[0] || null;
  const detailRecord = rows.find((r) => r.time === detailTime) || (detailTime ? selectedRecord : null);
  const startIdx = total ? (page - 1) * ROWS_PER_PAGE + 1 : 0;
  const endIdx = Math.min(total, page * ROWS_PER_PAGE);

  const doCsv = async () => {
    if (csvBusy) return;
    setCsvBusy(true);
    try { await downloadCsvFile(date); } finally { setCsvBusy(false); }
  };

  const dateNav = (compact = false) => (
    <div className="flex items-center gap-2 text-on-surface">
      <button type="button" aria-label="Previous day" onClick={() => setDate(shiftDate(date, -1))} className="p-1 -ml-1 text-on-variant"><ChevronLeft size={14} /></button>
      <span className={`inline-flex items-center gap-2 font-medium ${compact ? 'text-[13px]' : 'text-[13px]'}`}>
        <Calendar size={13} className="text-on-variant" />{fmtDateHuman(date, lang)}
      </span>
      <button type="button" aria-label="Next day" disabled={shiftDate(date, 1) > todayLocalStr()} onClick={() => setDate(shiftDate(date, 1))} className="p-1 text-on-variant disabled:opacity-30"><ChevronRight size={14} /></button>
      <span className="text-xs font-mono text-on-variant ml-1 tabular">{total}</span>
    </div>
  );

  if (detailTime) {
    return (
      <div className="lg:hidden">
        <MobileLogDetail record={detailRecord} date={date} initialFilter={detailFilterInit} onBack={() => { setDetailFilterInit(''); setSearchParams({}); }} />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-9 2xl:px-14 py-3 lg:py-5 gap-3 lg:gap-4 min-h-[calc(100dvh-54px)] lg:min-h-0">
      {/* Desktop toolbar */}
      <div className="hidden lg:flex items-center justify-between gap-4 flex-wrap">
        {dateNav()}
        <div className="flex items-center gap-6">
          <label className="flex items-center gap-2 border-b border-white/15 focus-within:border-champagne/60 pb-1.5 w-56 transition">
            <Search size={13} className="text-on-variant" />
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('common.searchParams')} className="bg-transparent outline-none text-xs text-on-surface placeholder:text-on-variant/50 w-full" />
          </label>
          <div className="flex items-center gap-4 text-xs font-medium">
            {['stream', 'table'].map((m) => (
              <button key={m} type="button" onClick={() => setViewMode(m)} className={`relative py-1 ${viewMode === m ? 'text-on-surface' : 'text-on-variant'}`}>
                {m === 'stream' ? t('common.stream') : t('common.table')}
                {viewMode === m && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-[2px] bg-on-surface rounded-full" />}
              </button>
            ))}
          </div>
          <button type="button" onClick={doCsv} className="glass-pill rounded-md px-3 py-1.5 text-xs font-mono text-on-surface inline-flex items-center gap-1.5 hover:border-white/25">
            <Download size={12} /> CSV
          </button>
        </div>
      </div>

      {/* Mobile toolbar */}
      <div className="lg:hidden">
        <div className="flex items-center justify-between">
          {dateNav(true)}
          <button type="button" onClick={doCsv} className="glass-pill rounded-md px-2.5 py-1 text-[11px] font-mono text-on-surface inline-flex items-center gap-1">
            <Download size={11} /> CSV
          </button>
        </div>
        <label className="mt-3 flex items-center gap-2 border-b border-white/10 py-2">
          <Search size={14} className="text-on-variant" />
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`${t('logs.searchPrefix')} ${PARAM_META.length}...`} className="bg-transparent outline-none text-xs text-on-surface placeholder:text-on-variant/60 w-full" />
        </label>
      </div>

      {q.isLoading && <div className="text-xs font-mono text-on-variant py-1">{t('common.loading')}</div>}

      {/* Desktop content — stretches full remaining viewport height */}
      <div className="hidden lg:flex lg:flex-col flex-1 min-h-0">
        {viewMode === 'stream' ? (
          <div className="grid grid-cols-12 gap-8 flex-1 min-h-0">
            <div className="col-span-7 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-2 shrink-0">
                <span className="micro-label">{t('logs.telemetryStream')}</span>
                <span className="text-[11px] font-label text-on-variant tabular">{t('logs.showing')} {startIdx}–{endIdx} {t('uptime.of')} {total}</span>
              </div>
              <div className="flex-1 min-h-0 flex flex-col">
                <StreamTable rows={rows} selectedTime={selectedRecord?.time} onSelect={(r) => setSelectedTime(r.time)} />
              </div>
              <div className="shrink-0 mt-auto"><Pagination page={page} pages={pages} onPage={setPage} /></div>
            </div>
            <div className="col-span-5 border-l border-white/10 pl-8 h-full overflow-hidden flex flex-col">
              <RecordInspector
                record={selectedRecord} query={query} allExpanded={allExpanded}
                onToggleAll={() => setAllExpanded((v) => !v)}
              />
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col">
            <LogsTableView rows={rows} />
            <div className="mt-auto"><Pagination page={page} pages={pages} onPage={setPage} /></div>
          </div>
        )}
      </div>

      {/* Mobile list */}
      <div className="lg:hidden flex-1 flex flex-col">
        {query.trim() ? (
          <div className="flex flex-col divide-y divide-white/[0.06]">
            <div className="text-[10px] font-label text-on-variant py-2">{t('logs.matching')}</div>
            {searchParamMeta(query).slice(0, 40).map((meta) => (
              <button
                key={meta.key}
                type="button"
                onClick={() => { setDetailFilterInit(meta.label); if (rows[0]) setSearchParams({ t: rows[0].time }); }}
                className="py-2.5 flex items-center justify-between text-left"
              >
                <span className="text-xs font-mono text-on-surface">{meta.label}</span>
                <span className="text-xs font-mono text-on-variant">{rows[0] ? formatParamValue(meta, rows[0]) : '—'}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {rows.map((r) => {
              const bat = isBatteryModeRow(r);
              return (
                <button key={r.time} type="button" onClick={() => { setDetailFilterInit(''); setSearchParams({ t: r.time }); }} className="w-full text-left py-3.5 group">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[12.5px] font-mono font-medium text-on-surface">
                      <span>{timeHM(r.time)}</span>
                      <span className={`w-1.5 h-1.5 rounded-full ${bat ? 'bg-champagne' : 'bg-muted'}`} />
                      <span className={bat ? 'text-champagne font-sans text-xs' : 'text-on-variant font-sans text-xs'}>{rowModeLabel(r, lang)}</span>
                    </div>
                    <span className="text-xs font-mono text-on-surface tabular">{r.pLoad || 0} W <span className="text-on-variant ml-0.5">›</span></span>
                  </div>
                  <div className="text-[10.5px] font-mono text-on-variant mt-1.5 tabular">
                    {String(r.soc).replace('%', '')}% · {r.vBat}V <span className="mx-1 text-white/20">·</span> {r.vacr || r.vepsr} V EPS <span className="mx-1 text-white/20">·</span> PV {r.ppv || 0} W
                  </div>
                </button>
              );
            })}
          </div>
        )}
        {!query.trim() && <div className="mt-auto pt-5"><Pagination page={page} pages={pages} onPage={setPage} centered /></div>}
      </div>
    </div>
  );
}

function Pagination({ page, pages, onPage, centered = false }) {
  const { t } = useFluxStore();
  return (
    <div className={`mt-2 pt-2.5 border-t border-white/[0.06] flex items-center gap-4 text-[11px] font-label text-on-variant ${centered ? 'justify-center' : 'justify-between'}`}>
      <span>{t('uptime.page')} {page} {t('uptime.of')} {pages}</span>
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage((p) => p - 1)} className="p-1 disabled:opacity-30 hover:text-on-surface"><ChevronLeft size={14} /></button>
        <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage((p) => p + 1)} className="p-1 disabled:opacity-30 hover:text-on-surface"><ChevronRight size={14} /></button>
      </div>
    </div>
  );
}
