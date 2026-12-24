import React, { useRef } from 'react';
import { useOverviewModel } from './hooks/useOverviewModel.js';
import { useHeroConnectors } from './hooks/useHeroConnectors.js';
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
    <div className={mobile ? 'flex flex-col items-start text-left' : 'w-[190px] xl:w-[228px] shrink-0 flex flex-col items-start text-left'}>
      <div className={`flex items-center gap-1.5 ${mobile ? 'text-[9.5px]' : 'text-[10px] lg:text-[12px]'} font-label font-medium tracking-wider uppercase whitespace-nowrap ${online || exporting ? 'text-ice' : 'text-on-variant'}`}>
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${online || exporting ? 'bg-ice' : 'bg-muted'}`} />
        {label}
      </div>
      {d ? (
        <div className={`${mobile ? 'text-[26px]' : 'text-[40px] xl:text-[42px]'} font-display font-semibold tracking-tight text-on-surface tabular leading-none ${mobile ? 'mt-1' : 'my-2'}`}>
          {fmtInt(watts)} W
        </div>
      ) : (
        <div className={`skel w-24 h-9 ${mobile ? 'mt-2 mb-1' : 'my-3'}`} />
      )}
      <div className={`${mobile ? 'text-[10px]' : 'text-xs lg:text-[12px]'} font-mono text-on-variant tabular`}>{d ? `${fmtFixed(online ? d?.gridVoltageV : 0, 1)} V` : '— V'}</div>
    </div>
  );
}

function HomeWing({ d, t, mobile = false }) {
  return (
    <div className={mobile ? 'flex flex-col items-end text-right' : 'w-[190px] xl:w-[228px] shrink-0 flex flex-col items-end text-right'}>
      <div className={`flex items-center gap-1.5 ${mobile ? 'text-[9.5px]' : 'text-[10px] lg:text-[12px]'} font-label font-medium tracking-wider uppercase whitespace-nowrap text-champagne`}>
        {t('hero.homeLoad')}
        <span className="w-1.5 h-1.5 rounded-full bg-champagne shrink-0" />
      </div>
      {d ? (
        <div className={`${mobile ? 'text-[26px]' : 'text-[40px] xl:text-[42px]'} font-display font-semibold tracking-tight text-on-surface tabular leading-none ${mobile ? 'mt-1' : 'my-2'}`}>
          {fmtInt(d?.homeW || 0)} W
        </div>
      ) : (
        <div className={`skel w-24 h-9 ${mobile ? 'mt-2 mb-1' : 'my-3'}`} />
      )}
      <div className={`${mobile ? 'text-[10px]' : 'text-xs lg:text-[12px]'} font-mono text-on-variant tabular whitespace-nowrap`}>
        {t('hero.daily')}: {d?.dailyKwh !== null && d?.dailyKwh !== undefined ? `${d.dailyKwh.toFixed(2)}` : '—'} kWh
      </div>
    </div>
  );
}

function BatterySocBlock({ m, mobile = false, labelRef }) {
  const { d, t } = m;
  return (
    <div className={`flex flex-col items-center text-center ${mobile ? '' : 'w-full pb-0.5'}`}>
      <span ref={labelRef} className="font-label text-[10px] tracking-[0.12em] text-on-variant uppercase mb-1">{t('hero.batterySoc')}</span>
      <div className="flex items-baseline justify-center gap-2.5">
        <span className={`font-display ${mobile ? 'text-[22px]' : 'text-[38px]'} font-semibold text-on-surface tabular leading-none tracking-tight`}>{d?.soc ?? '—'}%</span>
        <span className={`font-label font-medium text-sage tabular leading-none ${mobile ? 'text-[11px]' : 'text-[16px]'}`}>{fmtFixed(d?.usableKwh, 2)} kWh</span>
      </div>
      <div className={`mt-1.5 font-label text-on-variant tabular ${mobile ? 'text-[11px]' : 'text-[12px]'}`}>
        {fmtFixed(d?.vBatV, 1)} V <span className="mx-1 text-muted">·</span> {d?.iBatA > 0 ? '+' : ''}{fmtFixed(d?.iBatA, 1)} A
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
  const solarRef = useRef(null);
  const ringRef = useRef(null);
  const socRef = useRef(null);
  const { topH, bottomH } = useHeroConnectors(solarRef, ringRef, socRef, [Boolean(d)]);

  return (
    <div className="flex-1 flex flex-col w-full max-w-[1920px] mx-auto">
      {showBanner && (
        <div className="px-6 pt-2 text-center text-[10px] font-mono text-champagne/80">
          {t('common.offlineData')} {staleTime || '—'}
        </div>
      )}

      {/* Desktop: exact Stitch Flexbox schematic with continuous vertical/horizontal connectors */}
      <div className="hidden lg:flex relative flex-1 flex-col justify-between px-9 xl:px-14 2xl:px-16 py-7 min-h-[calc(100dvh-52px)]">
        <div className="grid grid-cols-3 items-start w-full shrink-0">
          <OnGridDurationBlock m={m} className="w-[260px] max-w-full" />
          <div ref={solarRef} className="flex justify-center"><SolarBlock d={d} t={t} showConnector={false} /></div>
          <EnergyBalanceBlock d={d} t={t} className="justify-self-end w-[276px] max-w-full flex flex-col items-end" />
        </div>

        <div className="flex items-center justify-between w-full my-auto shrink-0">
          <GridWing m={m} />
          <FlowConnector
            watts={exporting ? (d?.gridExportW || 0) : (d?.gridImportW || 0)}
            color="ice" arrow={exporting ? '←' : '→'} active={onGrid || exporting}
            label={!onGrid && !exporting ? 'OFF' : undefined} dotSide="start"
          />
          <div ref={ringRef} className="shrink-0 relative mx-2">
            {/* Dashed silver line from Solar straight to outer ring top */}
            <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[96.2%] border-l border-dashed border-[#A4B0BF]/55" style={{ height: topH }} />
            {/* Continuous silver line from outer ring bottom toward Battery SOC with inline flow pill */}
            <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[96.2%] flex items-center justify-center" style={{ height: bottomH }}>
              <div className="w-px h-full bg-[#9AA5B4]/45" />
              <div className={`absolute flow-pill-inline rounded-full px-3 py-0.5 font-label text-[12px] tabular whitespace-nowrap ${m.flowTone}`}>
                {m.flowText}
              </div>
            </div>
            <InverterRingHero d={d} size="clamp(268px, 22.5vw, 312px)" />
          </div>
          <FlowConnector watts={d?.homeW || 0} color="champagne" arrow="→" active={(d?.homeW || 0) > 5} dotSide="end" />
          <HomeWing d={d} t={t} />
        </div>

        <div className="w-full shrink-0 relative flex justify-center pt-1">
          <BatterySocBlock m={m} labelRef={socRef} />
        </div>

        <div className="absolute bottom-7 left-9 xl:left-14 2xl:left-16 w-[230px] xl:w-[260px]">
          <div className="micro-label text-[11px]">{m.runtime.label}</div>
          <div className="font-display text-[24px] font-semibold text-on-surface tabular leading-none mt-1.5">{m.runtime.value}</div>
          <div className="text-[11px] font-mono text-on-variant mt-1.5 tabular">{m.runtime.sub}</div>
        </div>

        <OutageScheduleWidget schedule={m.schedule} className="hidden lg:block absolute bottom-7 right-9 xl:right-14 2xl:right-16 w-[204px] xl:w-[232px]" />
      </div>

      {/* Mobile PWA layout matching Stitch Mobile Overview */}
      <div className="lg:hidden flex-1 flex flex-col justify-between px-6 pt-3 pb-4 gap-4 min-h-[calc(100dvh-132px)]">
        <div className="w-full flex flex-col items-center">
          <SolarBlock d={d} t={t} showConnector={false} />
          <div className="w-px h-[52px] border-l border-dashed border-[#A4B0BF]/50 mt-2 -mb-1" />

          <div className="w-full flex items-center justify-between gap-1">
            <div className="flex-1 min-w-0 flex flex-col items-start text-left">
              <span className="font-label text-[9px] text-on-variant uppercase tracking-[0.12em]">{t('hero.battery')}</span>
              <div className="font-display text-[17px] font-semibold text-on-surface tabular leading-tight mt-0.5">{d?.soc ?? '—'}%</div>
              <span className="font-label text-[10.5px] text-sage tabular mt-0.5 whitespace-nowrap">{fmtFixed(d?.usableKwh, 2)} kWh</span>
            </div>

            <div className="shrink-0 flex items-center justify-center">
              <InverterRingHero d={d} size="clamp(156px, 44vw, 172px)" compact />
            </div>

            <div className="flex-1 min-w-0 flex flex-col items-end text-right">
              <span className="font-label text-[9px] text-on-variant uppercase tracking-[0.12em]">{t('hero.estimation')}</span>
              <div className="font-display text-[14.5px] font-semibold text-on-surface tabular leading-tight mt-0.5 whitespace-nowrap">{m.runtime.value}</div>
              <span className={`font-label text-[10.5px] tabular mt-1 whitespace-nowrap ${m.flowTone}`}>{m.flowText}</span>
            </div>
          </div>

          {/* Diagonal V connectors from lower ring arc to dots above Grid/Home labels */}
          <div className="relative w-full">
            <svg className="pointer-events-none absolute inset-x-0 -top-[30px] w-full h-[62px] overflow-visible" viewBox="0 0 342 64" preserveAspectRatio="none" aria-hidden="true">
              <line x1="115" y1="4" x2="34" y2="50" stroke="#7BB8D4" strokeOpacity="0.75" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <circle cx="34" cy="50" r="2.3" fill="#7BB8D4" />
              <line x1="227" y1="4" x2="308" y2="50" stroke="#E2C285" strokeOpacity="0.75" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <circle cx="308" cy="50" r="2.3" fill="#E2C285" />
            </svg>
            <div className="grid grid-cols-2 items-start pt-7 pb-0.5">
              <GridWing m={m} mobile />
              <HomeWing d={d} t={t} mobile />
            </div>
          </div>
        </div>

        <div className="w-full flex flex-col gap-4 shrink-0">
          <OnGridDurationBlock m={m} className="w-full" />
          <OutageScheduleWidget schedule={m.schedule} className="w-full" />
        </div>
      </div>
    </div>
  );
}
