import React from 'react';
import { useFluxStore } from '../../../app/FluxContext.jsx';
import { currentOutagePeriod } from '../../../../../shared/schedule/logic.js';

const SEG_COLORS = { on: '#66B89A', off: '#D4958A', maybe: '#E2C285' };
const pad2 = (n) => String(Math.max(0, n)).padStart(2, '0');
const minToHM = (min) => (min >= 1440 ? '24:00' : `${pad2(Math.floor(min / 60) % 24)}:${pad2(Math.round(min) % 60)}`);

function curEndTime(curSlot, tomorrow) {
  if (curSlot.endMin < 1440 || !Array.isArray(tomorrow) || !tomorrow.length) return minToHM(curSlot.endMin);
  const tSlots = [...tomorrow].sort((a, b) => a.startMin - b.startMin);
  let cursor = 0;
  for (const ts of tSlots) {
    if (Math.round(ts.startMin) <= cursor && ts.status === curSlot.status && ts.endMin > cursor) {
      cursor = ts.endMin;
    } else if (ts.startMin >= cursor) {
      break;
    } else {
      break;
    }
  }
  return cursor > 0 && cursor < 1440 ? minToHM(cursor) : minToHM(curSlot.endMin);
}

function fmtDurMin(minutesTotal, lang) {
  const safe = Math.max(1, Math.round(Number(minutesTotal) || 0));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  const hu = lang === 'uk' ? 'г' : 'h';
  const mu = lang === 'uk' ? 'хв' : 'm';
  return h > 0 ? `${h}${hu} ${pad2(m)}${mu}` : `${m}${mu}`;
}

export default function OutageScheduleWidget({ schedule, className = '' }) {
  const { t, lang } = useFluxStore();

  let leftContent = <span className="text-[#BAC4D0]">…</span>;
  let rightContent = '';
  if (schedule) {
    const mod = Number(schedule.minuteOfDay) || 0;
    const isOff = schedule.nowStatus === 'off';
    const curSlot = (schedule.slots || []).find((s) => mod >= s.startMin && mod < s.endMin && (isOff ? s.status === 'off' : true))
      || (schedule.slots || []).find((s) => mod >= s.startMin && mod < s.endMin);

    if (curSlot && !isOff) {
      rightContent = `${minToHM(curSlot.startMin)}–${curEndTime(curSlot, schedule.tomorrow)}`;
    }

    if (isOff) {
      const period = (curSlot ? currentOutagePeriod(schedule.slots || [], schedule.yesterday, schedule.tomorrow, mod, 'off') : null)
        || schedule.currentOutage;
      const endRelMin = period ? period.endMin : (Number.isFinite(schedule.nextOn?.minutesUntil) ? mod + schedule.nextOn.minutesUntil : null);
      const remainingMin = endRelMin !== null ? Math.max(1, endRelMin - mod) : null;
      if (period?.label) rightContent = period.label;
      if (remainingMin !== null) {
        leftContent = (
          <>
            <span className="text-[#BAC4D0]">{t('hero.remaining')} </span>
            <span className="text-[15px] font-medium text-[#F1F5F9]">{fmtDurMin(remainingMin, lang)}</span>
          </>
        );
      } else {
        leftContent = <span className="text-[#BAC4D0]">{t('hero.offGridState')}</span>;
      }
    } else if (schedule.nextOff && Number.isFinite(schedule.nextOff.minutesUntil) && !schedule.emergency?.active) {
      leftContent = (
        <>
          <span className="text-[#BAC4D0]">{t('hero.nextIn')} </span>
          <span className="text-[15px] font-medium text-[#F1F5F9]">{fmtDurMin(schedule.nextOff.minutesUntil, lang)}</span>
        </>
      );
    } else if (schedule.emergency?.active) {
      leftContent = <span className="text-[#BAC4D0]">{t('hero.emergencyShort')}</span>;
    } else {
      leftContent = <span className="text-[#BAC4D0]">{t('hero.onGridState')}</span>;
    }
  }

  const nowLeft = Math.min(99.8, Math.max(0.2, schedule?.nowPct ?? 0));

  return (
    <div className={`flex flex-col gap-1.5 text-left ${className}`}>
      <span className="self-start lg:self-end text-left lg:text-right font-label text-[10px] leading-[14px] lg:text-[12px] lg:leading-4 font-medium tracking-[1px] text-[#BAC4D0] uppercase">{t('hero.outageSchedule')}</span>
      <div className="w-full flex items-baseline justify-between gap-2 font-label text-[11px] leading-[15px] lg:text-[12px] lg:leading-[17px] font-medium tracking-[0.4px] tabular-nums whitespace-nowrap">
        <span className="text-left">{leftContent}</span>
        {rightContent ? <span className="text-right text-[#BAC4D0]">{rightContent}</span> : null}
      </div>

      <div className="relative w-full h-[5px] lg:h-[7px] mt-0.5">
        <div className="w-full h-full rounded-full overflow-hidden flex items-stretch gap-[2px] bg-[#252A32]">
          {schedule?.segments?.length ? schedule.segments.filter((s) => s.widthPct > 0).map((s, i) => (
            <div key={i} style={{ flex: s.widthPct, background: SEG_COLORS[s.status] || SEG_COLORS.on }} className="h-full" />
          )) : <div className="w-full h-full bg-white/5" />}
        </div>
        {schedule && (
          <div
            className="pointer-events-none absolute -top-[3.5px] -translate-x-1/2 w-[2.5px] h-[14px] bg-[#F1F5F9] rounded-full shadow-[0_0_8px_rgba(241,245,249,0.75)]"
            style={{ left: `${nowLeft}%` }}
          />
        )}
      </div>

      <div className="w-full flex items-center justify-between font-label text-[10px] leading-[14px] lg:text-[12px] lg:leading-4 font-medium tracking-[0.6px] lg:tracking-[1px] text-[#BAC4D0]/75 tabular-nums mt-0.5">
        <span>00:00</span><span>12:00</span><span>24:00</span>
      </div>
    </div>
  );
}

