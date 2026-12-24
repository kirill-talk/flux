import React from 'react';
import ParamGroups from './ParamGroups.jsx';
import { PARAM_META, PINNED_COUNT } from '../../../../../shared/params/paramMeta.js';
import { timeHM } from '../../../shared/utils/format.js';
import { useFluxStore } from '../../../app/FluxContext.jsx';

export function isBatteryModeRow(row) {
  if (!row) return false;
  if (row.isGridOnline !== undefined && row.isGridOnline !== null) return !row.isGridOnline;
  const gridV = parseFloat(row.vacr);
  if (Number.isFinite(gridV) && gridV > 0) return gridV <= 50;
  const st = String(row.statusText || '').toLowerCase();
  if (st.includes('grid') && !st.includes('eps')) return false;
  return true;
}

export function rowModeLabel(row, lang = 'en') {
  if (!row) return '—';
  const uk = lang === 'uk';
  const gridOn = !isBatteryModeRow(row);
  if (gridOn) return (parseFloat(row.pCharge) > 50) ? (uk ? 'Заряд АКБ' : 'Charging') : (uk ? 'Мережа' : 'Grid');
  return uk ? 'АКБ' : 'Battery';
}

export default function RecordInspector({ record, dateLabel, query, allExpanded, onToggleAll }) {
  const { t, lang } = useFluxStore();
  if (!record) {
    return <div className="h-full flex items-center justify-center text-xs text-on-variant font-label">{t('logs.selectFromStream')}</div>;
  }
  const bat = isBatteryModeRow(record);
  const hex = record.status || '0x00';
  const timeOnly = String(record.time || '').split(' ').pop() || timeHM(record.time);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between gap-2 flex-wrap pb-3 border-b border-white/10">
        <div className="flex items-baseline gap-3 flex-wrap">
          <span className="text-[23px] font-mono font-normal text-on-surface tabular">{timeOnly}</span>
          <span className={`inline-flex items-center gap-1.5 text-xs font-mono ${bat ? 'text-champagne' : 'text-ice'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${bat ? 'bg-champagne' : 'bg-ice'}`} />
            {rowModeLabel(record, lang)} <span className="text-on-variant">· {hex}</span>
          </span>
        </div>
        <span className="micro-label">{PARAM_META.length} {t('logs.paramsWord')}</span>
      </div>

      <div className="mt-3 flex-1 overflow-y-auto pr-1">
        <ParamGroups record={record} allExpanded={allExpanded || Boolean(query && query.trim())} query={query} />
      </div>

      <div className="pt-3 mt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[10.5px] font-mono text-on-variant">
        <span>{PINNED_COUNT} {t('logs.pinnedWord')}</span>
        <button type="button" onClick={onToggleAll} className="text-on-surface/85 hover:text-champagne transition">
          {allExpanded ? t('common.showPrimaryOnly') : t('common.showAllRegisters')}
        </button>
      </div>
    </div>
  );
}
