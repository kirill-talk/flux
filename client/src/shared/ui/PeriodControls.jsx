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
    <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-white/[0.09] sm:border-b-0 sm:pb-0 sm:py-1 relative shrink-0">
      <div className="flex items-center gap-1.5 sm:gap-2.5 text-on-surface text-[12px] sm:text-[12.5px] font-label tabular whitespace-nowrap">
        <button
          type="button"
          aria-label={t('period.prevDay')}
          onClick={() => onDateChange(shiftDate(date, -1))}
          className="p-1 -ml-1 text-on-variant hover:text-on-surface transition-colors duration-state-change"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="inline-flex items-center gap-1.5 sm:gap-2 font-medium whitespace-nowrap">
          <Calendar size={13} className="text-on-variant shrink-0" />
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

      <div className="flex items-center gap-3.5 sm:gap-5 relative border-b border-white/[0.07] sm:border-b-0 -mb-2.5 sm:mb-0 pb-0">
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
              className={`relative pb-2 sm:py-1 text-[11.5px] sm:text-[12px] font-label font-medium whitespace-nowrap transition-colors duration-state-change ${active ? 'text-[#F1F5F9]' : 'text-[#8E99A8] hover:text-[#F1F5F9]'}`}
            >
              {m.labelKey ? (<><span className="sm:hidden tracking-widest">···</span><span className="hidden sm:inline">{t(m.labelKey)}</span></>) : m.label}
              {active && (
                <>
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-[radial-gradient(ellipse_at_bottom,rgba(241,245,249,0.16)_0%,rgba(226,194,133,0.08)_45%,transparent_75%)]" />
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3 sm:w-[14px] h-[2px] rounded-full bg-gradient-to-r from-[#F1F5F9] via-[#F7E7C6] to-[#E2C285] shadow-[0_0_8px_rgba(241,245,249,0.75),0_0_12px_rgba(226,194,133,0.45)]" />
                </>
              )}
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
