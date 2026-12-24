import React from 'react';
import { useFluxStore } from '../../../app/FluxContext.jsx';

const SEG_COLORS = { on: '#7CC6B2', off: '#D98276', maybe: '#E2C285' };

export default function OutageScheduleWidget({ schedule, className = '' }) {
  const { t } = useFluxStore();
  let headline = schedule?.headline || (schedule === null ? t('common.loading') : '…');
  if (/no more outages/i.test(headline)) headline = t('hero.noMoreOutages');
  else if (/next outage/i.test(headline)) headline = headline.replace(/next outage/i, t('hero.nextOutage'));

  return (
    <div className={className}>
      <div className="flex items-center justify-between lg:justify-between gap-3 flex-wrap">
        <span className="micro-label">{t('hero.outageSchedule')}</span>
        <span className="text-[11.5px] font-mono text-on-surface tabular text-right lg:ml-auto">
          {headline}
        </span>
      </div>
      <div className="relative mt-2.5 h-[6px] w-full rounded-[2px] bg-surface-low overflow-hidden flex">
        {schedule?.segments?.length ? schedule.segments.map((s, i) => (
          <div
            key={i}
            style={{ width: `${s.widthPct}%`, background: SEG_COLORS[s.status] || SEG_COLORS.on }}
            className="h-full"
          />
        )) : <div className="w-full h-full bg-white/5" />}
        {schedule && (
          <div className="absolute -top-1 -bottom-1 w-[2px] bg-on-surface shadow-[0_0_6px_#fff]" style={{ left: `${schedule.nowPct ?? 0}%` }} />
        )}
      </div>
      <div className="flex justify-between text-[10.5px] font-mono text-on-variant mt-2 tabular">
        <span>00:00</span><span>12:00</span><span>24:00</span>
      </div>
    </div>
  );
}
