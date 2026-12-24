import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { fmtShortDur, fmtInt, fmtHMS } from '../../../shared/utils/format.js';

export function OnGridDurationBlock({ m, className = '' }) {
  const ready = Boolean(m.d?.powerSource);
  const title = ready ? (m.onGrid ? m.t('hero.onGridDuration') : m.t('hero.onBatteryDuration')) : m.t('hero.onGridDuration');
  const hStr = fmtHMS(m.sessionSec);
  const hasDaily = m.d?.dailyGridSec !== null && m.d?.dailyGridSec !== undefined;
  return (
    <section className={`flex flex-col gap-1.5 ${className}`}>
      <span className="font-label text-[12px] leading-4 font-medium tracking-[1px] text-[#BAC4D0] uppercase">{title}</span>
      {ready ? (
        <div className="font-display text-[24px] leading-[30px] font-medium tracking-[-0.3px] text-[#F1F5F9] tabular-nums">{hStr}</div>
      ) : (
        <div className="h-[30px] w-32 skel" />
      )}
      <div className="w-full h-1.5 rounded-full bg-[#1B2027] p-px overflow-hidden flex gap-0.5">
        <div className="h-full rounded-full bg-[#7BB8D4] transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, m.gridPct || 0))}%` }} />
        <div className="h-full rounded-full bg-[#E2C285] transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, m.batPct || 0))}%` }} />
      </div>
      <div className="flex items-center justify-between font-label text-[12px] leading-4 font-medium tracking-[1px] text-[#BAC4D0] tabular-nums">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-[#7BB8D4] shrink-0" />{hasDaily ? `${m.t('hero.gridShort')} ${fmtShortDur(m.gridSec, m.lang)}` : `${m.t('hero.gridShort')} —`}
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E2C285] shrink-0" />{hasDaily ? `${m.t('hero.batShort')} ${fmtShortDur(m.batSec, m.lang)}` : `${m.t('hero.batShort')} —`}
        </span>
      </div>
    </section>
  );
}

export function SolarBlock({ d, t, showConnector = true }) {
  const pv = d?.pvW || 0;
  const active = pv > 15;
  return (
    <div className="flex flex-col items-center text-center">
      <div className="inline-flex items-center gap-1.5 lg:gap-2 text-on-surface">
        {active ? <Sun size={14} className="text-champagne" /> : <Moon size={13} className="text-on-variant" />}
        <span className="font-display text-[12.5px] lg:text-[16px] tracking-wide uppercase font-medium tabular">{t('hero.solar')} · {active ? `${fmtInt(pv)} W` : '0 W'}</span>
      </div>
      <div className="font-label text-[10px] lg:text-[11px] text-on-variant mt-0.5 normal-case">{active ? t('hero.solarProducing') : t('hero.nightStandby')}</div>
      <div className="hidden lg:block text-[11px] font-mono text-on-variant mt-1 tabular">
        PV1 {Number(d?.vpv1 || 0).toFixed(1)}V · PV2 {Number(d?.vpv2 || 0).toFixed(1)}V
      </div>
      {showConnector && <div className="w-px h-10 lg:h-14 border-l border-dashed border-white/25 mt-4" />}
    </div>
  );
}

export function EnergyBalanceBlock({ d, t, className = '' }) {
  const home = Math.max(0, Math.round(d?.homeW || 0));
  const loss = Math.max(0, Math.round(d?.lossW || 0));
  const batB = Math.round(d?.batBalanceW || 0);
  const total = Math.max(1, home + loss + Math.abs(batB));
  const balanceW = d ? (d.energyBalanceW ?? (home + loss)) : null;
  const batLabel = batB < 0 ? `−${Math.abs(batB)}` : `${batB}`;
  const batColor = batB >= 0 ? '#66B89A' : '#D48C7B';
  const segs = [
    { pct: (home / total) * 100, color: '#E2C285', key: 'h' },
    { pct: (loss / total) * 100, color: '#9AA5B4', key: 'i' },
    { pct: (Math.abs(batB) / total) * 100, color: batColor, key: 'b' },
  ];
  return (
    <section className={`flex flex-col items-end text-right gap-1.5 ${className}`}>
      <span className="font-label text-[12px] leading-4 font-medium tracking-[1px] text-[#BAC4D0] uppercase">{t('hero.energyBalance')}</span>
      {balanceW !== null ? (
        <div className="font-display text-[24px] leading-[30px] font-medium tracking-[-0.3px] text-[#F1F5F9] tabular-nums">{balanceW} W</div>
      ) : (
        <div className="h-[30px] w-24 skel" />
      )}
      <div className="w-full h-1.5 rounded-full bg-[#1B2027] p-px overflow-hidden flex gap-0.5">
        {segs.map((s) => (
          <div key={s.key} className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, s.pct))}%`, background: s.color }} />
        ))}
      </div>
      <div className="w-full flex items-center justify-between font-label text-[11px] leading-4 text-[#BAC4D0] tabular-nums whitespace-nowrap">
        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#E2C285] shrink-0" />{t('hero.shortHome')} {home} W</span>
        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#9AA5B4] shrink-0" />{t('hero.shortInv')} {loss} W</span>
        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: batColor }} />{t('hero.shortBat')} {batLabel} W</span>
      </div>
    </section>
  );
}
