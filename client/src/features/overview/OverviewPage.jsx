import React from 'react';
import { useOverviewModel } from './hooks/useOverviewModel.js';
import InverterRingHero from './components/InverterRingHero.jsx';
import FlowConnector from './components/FlowConnector.jsx';
import OutageScheduleWidget from './components/OutageScheduleWidget.jsx';
import { OnGridDurationBlock, SolarBlock, EnergyBalanceBlock } from './components/OverviewBlocks.jsx';
import { fmtFixed, fmtInt, fmtClock } from '../../shared/utils/format.js';

function GridWing({ m, mobile = false }) {
  const { d, t } = m;
  const exporting = (d?.gridExportW || 0) > (d?.gridImportW || 0) && (d?.gridExportW || 0) > 10;
  const online = Boolean(d?.isGridOnline);
  const label = exporting ? t('hero.gridExport') : (!online ? t('hero.gridOffline') : t('hero.gridInput'));
  const watts = exporting ? d.gridExportW : (online ? (d?.gridImportW || 0) : 0);
  return (
    <div className={mobile ? 'flex flex-col' : 'w-[210px] xl:w-[235px] shrink-0 flex flex-col'}>
      <div className={`flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase ${online ? 'text-ice' : 'text-on-variant'}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${online ? 'bg-ice' : 'bg-muted'}`} />
        {label}
      </div>
      {d ? (
        <div className={`${mobile ? 'text-[28px]' : 'text-[44px]'} font-display font-normal tracking-tight text-on-surface tabular leading-none ${mobile ? 'mt-1.5' : 'my-2'}`}>
          {fmtInt(watts)} W
        </div>
      ) : (
        <div className={`skel w-24 h-9 ${mobile ? 'mt-2 mb-1' : 'my-3'}`} />
      )}
      <div className="text-xs lg:text-[13px] font-mono text-on-variant tabular">{d ? `${fmtFixed(online ? d?.gridVoltageV : 0, 1)} V` : '— V'}</div>
    </div>
  );
}

function HomeWing({ d, t, mobile = false }) {
  return (
    <div className={mobile ? 'flex flex-col items-end text-right' : 'w-[210px] xl:w-[235px] shrink-0 flex flex-col items-end text-right'}>
      <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-champagne">
        {t('hero.homeLoad')}
        <span className="w-1.5 h-1.5 rounded-full bg-champagne" />
      </div>
      {d ? (
        <div className={`${mobile ? 'text-[28px]' : 'text-[44px]'} font-display font-normal tracking-tight text-on-surface tabular leading-none ${mobile ? 'mt-1.5' : 'my-2'}`}>
          {fmtInt(d?.homeW || 0)} W
        </div>
      ) : (
        <div className={`skel w-24 h-9 ${mobile ? 'mt-2 mb-1' : 'my-3'}`} />
      )}
      <div className="text-xs lg:text-[13px] font-mono text-on-variant tabular">
        {t('hero.daily')}: {d?.dailyKwh !== null && d?.dailyKwh !== undefined ? `${d.dailyKwh.toFixed(2)}` : '—'} kWh
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const m = useOverviewModel();
  const { d, t } = m;
  const onGrid = Boolean(d?.isGridOnline);
  const exporting = (d?.gridExportW || 0) > (d?.gridImportW || 0) && (d?.gridExportW || 0) > 10;
  const showBanner = d && (d.stale || d.__cachedAt);
  const staleTime = d?.__cachedAt ? fmtClock(new Date(d.__cachedAt)).slice(0, 5) : null;

  return (
    <div className="flex-1 flex flex-col w-full max-w-[1920px] mx-auto">
      {showBanner && (
        <div className="px-6 pt-2 text-center text-[10px] font-mono text-champagne/80">
          {t('common.offlineData')} {staleTime || '—'}
        </div>
      )}

      {/* Desktop: strict flex single-viewport schematic */}
      <div className="hidden lg:flex flex-1 flex-col justify-between px-9 xl:px-12 2xl:px-16 py-6 min-h-[calc(100dvh-52px)]">
        <div className="grid grid-cols-[240px_1fr_240px] xl:grid-cols-[280px_1fr_280px] 2xl:grid-cols-[330px_1fr_330px] items-start gap-6">
          <OnGridDurationBlock m={m} />
          <SolarBlock d={d} t={t} />
          <EnergyBalanceBlock d={d} t={t} />
        </div>

        <div className="flex items-center justify-center w-full my-4 gap-2 xl:gap-4">
          <GridWing m={m} />
          <FlowConnector
            watts={exporting ? (d?.gridExportW || 0) : (d?.gridImportW || 0)}
            color="ice" arrow={exporting ? '←' : '→'} active={onGrid || exporting}
            label={!onGrid && !exporting ? 'OFF' : undefined}
          />
          <div className="shrink-0 mx-2">
            <InverterRingHero d={d} />
          </div>
          <FlowConnector watts={d?.homeW || 0} color="champagne" arrow="→" active={(d?.homeW || 0) > 5} />
          <HomeWing d={d} t={t} />
        </div>

        <div className="grid grid-cols-[240px_1fr_240px] xl:grid-cols-[280px_1fr_280px] 2xl:grid-cols-[330px_1fr_330px] items-end gap-6">
          <div>
            <div className="micro-label">{m.runtime.label}</div>
            <div className="text-[30px] font-light text-on-surface tabular leading-tight mt-1">{m.runtime.value}</div>
            <div className="text-[11px] font-mono text-on-variant mt-1.5 tabular">{m.runtime.sub}</div>
          </div>

          <div className="flex flex-col items-center text-center -mt-6">
            <div className="w-px h-8 bg-white/20" />
            <span className={`glass-pill rounded-full px-3 py-0.5 text-[11px] font-mono tabular ${m.flowTone} relative -my-3.5 z-10`}>
              {m.flowText}
            </span>
            <div className="micro-label mt-5">{t('hero.batterySoc')}</div>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="text-[44px] font-normal tracking-tight text-on-surface tabular leading-none">{d?.soc ?? '—'}%</span>
              <span className="text-xl text-sage tabular">{fmtFixed(d?.usableKwh, 2)} kWh</span>
            </div>
            <div className="text-xs font-mono text-on-variant mt-2 tabular">
              {fmtFixed(d?.vBatV, 1)} V <span className="mx-1.5 text-muted">·</span> {d?.iBatA > 0 ? '+' : ''}{fmtFixed(d?.iBatA, 1)} A
            </div>
          </div>

          <OutageScheduleWidget schedule={m.schedule} className="w-full max-w-[300px] justify-self-end" />
        </div>
      </div>

      {/* Mobile PWA layout from Stitch */}
      <div className="lg:hidden flex flex-col px-5 pt-3 gap-4">
        <SolarBlock d={d} t={t} showConnector={false} />
        <div className="w-px h-7 border-l border-dashed border-white/25 mx-auto -mt-1" />

        <div className="flex items-center justify-between px-1">
          <div className="flex flex-col shrink-0">
            <span className="micro-label">{t('hero.battery')}</span>
            <span className="text-[22px] font-normal text-on-surface tabular mt-1 whitespace-nowrap">{d?.soc ?? '—'}%</span>
            <span className="text-[11px] font-mono text-sage tabular mt-0.5 whitespace-nowrap">{fmtFixed(d?.usableKwh, 2)} kWh</span>
          </div>
          <InverterRingHero d={d} size="clamp(152px, 46vw, 188px)" compact />
          <div className="flex flex-col items-end text-right shrink-0">
            <span className="micro-label">{t('hero.estimation')}</span>
            <span className="text-[20px] sm:text-[22px] font-normal text-on-surface tabular mt-1 whitespace-nowrap">{m.runtime.value}</span>
            <span className={`text-[11.5px] font-mono tabular mt-0.5 ${m.flowTone}`}>{m.flowText}</span>
          </div>
        </div>

        <svg viewBox="0 0 360 44" className="w-full h-11 -my-1" aria-hidden="true">
          <line x1="132" y1="0" x2="28" y2="40" stroke="#7BB8D4" strokeOpacity="0.55" strokeWidth="1" />
          <circle cx="28" cy="40" r="2.4" fill="#7BB8D4" />
          <line x1="228" y1="0" x2="332" y2="40" stroke="#E2C285" strokeOpacity="0.55" strokeWidth="1" />
          <circle cx="332" cy="40" r="2.4" fill="#E2C285" />
        </svg>

        <div className="grid grid-cols-2 gap-4 -mt-4">
          <GridWing m={m} mobile />
          <HomeWing d={d} t={t} mobile />
        </div>

        <div className="mt-5">
          <OnGridDurationBlock m={m} />
        </div>
        <OutageScheduleWidget schedule={m.schedule} className="mt-4" />
      </div>
    </div>
  );
}
