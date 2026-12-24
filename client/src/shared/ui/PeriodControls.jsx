import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { shiftDate, todayLocalStr } from '../utils/period.js';
import { fmtDateHuman } from '../utils/format.js';
import { useFluxStore } from '../../app/FluxContext.jsx';

const MODES = [
  { id: '1d', label: '1D' }, { id: '7d', label: '7D' }, { id: '30d', label: '30D' }, { id: 'custom', labelKey: 'period.custom' },
];

export default function PeriodControls({ date, onDateChange, periodMode, onPeriodMode, customRange, onCustomRange, rightText, lang = 'en' }) {
  const { t } = useFluxStore();
  const [customOpen, setCustomOpen] = useState(false);
  const [draft, setDraft] = useState(customRange || { start: date, end: date });
  const today = todayLocalStr();
  const isFuture = (d) => d > today;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-1 relative">
      <div className="flex items-center gap-2.5 text-on-surface text-[12.5px] font-label tabular">
        <button
          type="button"
          aria-label={t('period.prevDay')}
          onClick={() => onDateChange(shiftDate(date, -1))}
          className="p-1 -ml-1 text-on-variant hover:text-on-surface transition-colors duration-state-change"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="inline-flex items-center gap-2 font-medium">
          <Calendar size={14} className="text-on-variant" />
          <span>{fmtDateHuman(date, lang)}</span>
        </span>
        <button
          type="button"
          aria-label={t('period.nextDay')}
          disabled={isFuture(shiftDate(date, 1))}
          onClick={() => onDateChange(shiftDate(date, 1))}
          className="p-1 text-on-variant hover:text-on-surface transition-colors duration-state-change disabled:opacity-30"
        >
          <ChevronRight size={15} />
        </button>
        {rightText && (
          <span className="text-on-variant/80 text-[12px] font-label pl-2 before:content-['·'] before:mr-3 hidden sm:inline">{rightText}</span>
        )}
      </div>

      <div className="flex items-center gap-4 sm:gap-5 relative">
        {MODES.map((m) => {
          const active = periodMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onPeriodMode(m.id);
                if (m.id === 'custom') {
                  setDraft(customRange || { start: date, end: date });
                  setCustomOpen((v) => !v);
                } else setCustomOpen(false);
              }}
              className={`relative py-1 text-[12px] font-label font-medium transition-colors duration-state-change ${active ? 'text-[#F1F5F9]' : 'text-[#8E99A8] hover:text-[#F1F5F9]'}`}
            >
              {m.labelKey ? t(m.labelKey) : m.label}
              {active && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-5 h-[2px] rounded-full bg-on-surface shadow-[0_0_10px_rgba(255,255,255,0.6)] transition-all duration-200" />}
            </button>
          );
        })}

        {customOpen && (
          <div className="absolute right-0 top-9 z-30 glass-panel rounded-xl p-4 w-64 flex flex-col gap-3 page-enter">
            <div className="micro-label">{t('period.customRange')}</div>
            <label className="flex items-center justify-between text-xs font-label text-on-variant">
              {t('period.from')}
              <input type="date" value={draft.start} onChange={(e) => setDraft((d) => ({ ...d, start: e.target.value }))} className="bg-surface-low text-on-surface rounded px-2 py-1 border border-white/10 font-label" />
            </label>
            <label className="flex items-center justify-between text-xs font-label text-on-variant">
              {t('period.to')}
              <input type="date" value={draft.end} onChange={(e) => setDraft((d) => ({ ...d, end: e.target.value }))} className="bg-surface-low text-on-surface rounded px-2 py-1 border border-white/10 font-label" />
            </label>
            <button
              type="button"
              onClick={() => {
                if (draft.start && draft.end && draft.start <= draft.end) { onCustomRange(draft); setCustomOpen(false); }
              }}
              className="rounded-lg py-2 bg-surface-high text-on-surface text-xs font-semibold border border-white/10 hover:bg-surface-pewter transition-colors"
            >
              {t('period.apply')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
