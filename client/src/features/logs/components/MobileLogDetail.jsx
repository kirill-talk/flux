import React, { useState, useEffect } from 'react';
import { ChevronLeft, Download } from 'lucide-react';
import ParamGroups from './ParamGroups.jsx';
import { isBatteryModeRow, rowModeLabel } from './RecordInspector.jsx';
import { PARAM_META } from '../../../../../shared/params/paramMeta.js';
import { fmtDateHuman } from '../../../shared/utils/format.js';
import { downloadCsvFile } from '../../../shared/api/client.js';

export default function MobileLogDetail({ record, date, onBack, initialFilter = '' }) {
  const [filter, setFilter] = useState(initialFilter);
  const [showAll, setShowAll] = useState(false);
  useEffect(() => { setFilter(initialFilter); }, [initialFilter]);

  if (!record) {
    return (
      <div className="p-6 text-center">
        <button type="button" onClick={onBack} className="text-sm text-on-surface">‹ Журнал</button>
        <div className="text-xs text-on-variant mt-4">Запис не на цій сторінці / Record not on this page</div>
      </div>
    );
  }

  const bat = isBatteryModeRow(record);
  const timeOnly = String(record.time || '').split(' ')[1] || record.time;

  return (
    <div className="px-4 pt-3 pb-4 flex flex-col">
      <div className="flex items-center justify-between pb-3">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-xs text-on-surface font-medium py-1">
          <ChevronLeft size={15} /> Logs
        </button>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-mono text-on-variant">{PARAM_META.length} PARAMS</span>
          <button type="button" onClick={() => downloadCsvFile(date).catch(() => {})} className="glass-pill rounded-md px-2.5 py-1 text-[10.5px] font-mono text-on-surface inline-flex items-center gap-1">
            <Download size={11} /> CSV
          </button>
        </div>
      </div>

      <div className="flex items-baseline justify-between flex-wrap gap-2 border-b border-white/10 pb-3">
        <div className="flex items-baseline gap-2.5 flex-wrap">
          <span className="text-[20px] font-mono font-semibold text-on-surface tabular">{timeOnly}</span>
          <span className={`text-xs font-mono inline-flex items-center gap-1.5 ${bat ? 'text-champagne' : 'text-ice'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${bat ? 'bg-champagne' : 'bg-ice'}`} />
            {rowModeLabel(record)}
          </span>
          <span className="text-xs font-mono text-on-variant">· {record.status || '0x00'}</span>
        </div>
        <span className="text-xs font-mono text-on-variant tabular">{fmtDateHuman(date, 'en')}</span>
      </div>

      <input
        type="text"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter parameters…"
        className="mt-3 mb-4 w-full bg-transparent border-b border-white/10 focus:border-champagne/50 outline-none py-2 text-xs font-mono text-on-surface placeholder:text-on-variant/50 transition"
      />

      <ParamGroups record={record} allExpanded={showAll || Boolean(filter.trim())} query={filter} />

      <div className="mt-5 pt-3 border-t border-white/10 flex flex-col items-center gap-2 text-[10px] font-mono text-on-variant text-center">
        <span>{showAll || filter.trim() ? 'Showing matching registers' : 'Showing 22 of 90 registers · Scroll for all'}</span>
        {!filter.trim() && (
          <button type="button" onClick={() => setShowAll((v) => !v)} className="text-champagne py-1">
            {showAll ? 'Show primary 22 only' : 'Show all 90 registers'}
          </button>
        )}
      </div>
    </div>
  );
}
