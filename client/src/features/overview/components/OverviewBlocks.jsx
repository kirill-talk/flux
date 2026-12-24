import React from 'react';
import { Moon, Sun } from 'lucide-react';
import SegmentedBar from '../../../shared/ui/SegmentedBar.jsx';
import { fmtShortDur, fmtInt, fmtHMS } from '../../../shared/utils/format.js';

export function OnGridDurationBlock({ m, className = '' }) {
  const ready = Boolean(m.d?.powerSource);
  const title = ready ? (m.onGrid ? m.t('hero.onGridDuration') : m.t('hero.onBatteryDuration')) : m.t('hero.onGridDuration');
  const hStr = fmtHMS(m.sessionSec);
  const hasDaily = m.d?.dailyGridSec !== null && m.d?.dailyGridSec !== undefined;
  return (
    <div className={className}>
      <div className="micro-label">{title}</div>
      {ready ? (
        <div className="font-display text-[24px] font-semibold text-on-surface tabular leading-none mt-1.5">{hStr}</div>
      ) : (
        <div className="mt-2 h-7 w-32 skel" />
      )}
      <SegmentedBar
        className="mt-2.5"
        height={5}
        segments={[{ pct: m.gridPct, color: '#7BB8D4', key: 'g' }, { pct: m.batPct, color: '#E2C285', key: 'b' }]}
      />
      <div className="flex items-center justify-between mt-2 text-[10.5px] lg:text-[11px] font-mono text-on-variant tabular">
        <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-ice" />{hasDaily ? `${m.t('hero.gridShort')} ${fmtShortDur(m.gridSec, m.lang)}` : `${m.t('hero.gridShort')} —`}</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-champagne" />{hasDaily ? `${m.t('hero.batShort')} ${fmtShortDur(m.batSec, m.lang)}` : `${m.t('hero.batShort')} —`}</span>
      </div>
    </div>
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
  const home = d?.homeW || 0;
  const loss = d?.lossW || 0;
  const batB = d?.batBalanceW || 0;
  const total = Math.max(1, home + loss + Math.abs(batB));
  const balanceW = d ? (d.energyBalanceW ?? (home + loss)) : null;
  const batLabel = batB < 0 ? `−${Math.abs(batB)}` : `${batB}`;
  const segs = [
    { pct: (home / total) * 100, color: '#E2C285', key: 'h' },
    { pct: (loss / total) * 100, color: '#9AA5B4', key: 'i' },
    { pct: (Math.abs(batB) / total) * 100, color: batB >= 0 ? '#66B89A' : '#D48C7B', key: 'b' },
  ];
  return (
    <div className={className}>
      <div className="micro-label text-right text-[10.5px] lg:text-[11px]">{t('hero.energyBalance')}</div>
      <div className="font-display text-[24px] lg:text-[26px] 2xl:text-[30px] font-semibold text-on-surface tabular leading-none mt-1.5 text-right">{balanceW !== null ? `${balanceW} W` : '—'}</div>
      <SegmentedBar className="mt-2.5" height={5} segments={segs} />
      <div className="flex items-center justify-end flex-wrap gap-x-2.5 gap-y-1 mt-2 text-[10px] lg:text-[10.5px] font-mono text-on-variant tabular">
        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-champagne" />{t('hero.shortHome')} {home} W</span>
        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#9AA5B4]" />{t('hero.shortInv')} {loss} W</span>
        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-coral" />{t('hero.shortBat')} {batLabel} W</span>
      </div>
    </div>
  );
}
