import React from 'react';
import ConsumptionTooltip from './ConsumptionTooltip.jsx';
import { useFluxStore } from '../../../app/FluxContext.jsx';

export default function EnergyPulseMobile({ data, selectedIdx, onSelect, windowLabel, rangeDays = 1 }) {
  const { t } = useFluxStore();
  const buckets = data?.buckets || [];
  const maxSide = Math.max(500, ...buckets.filter((b) => b.hasData).map((b) => Math.max((b.gridW || 0) + (b.dischargeW || 0), (b.loadW || 0) + (b.chargeW || 0) + (b.invW || 0))));
  const stepH = buckets.length > 40 ? 6 : buckets.length > 26 ? 8 : 12;
  const rowH = stepH + 2;
  const listH = buckets.length * rowH;
  const labelEvery = rangeDays <= 1 ? (buckets.length > 40 ? 8 : 6) : rangeDays <= 7 ? 4 : 5;

  // Floating tooltip directly under active bar (clamped inside chart list bounds)
  const tooltipMaxTop = Math.max(0, listH - 178);
  const tooltipTop = selectedIdx !== null ? Math.min(Math.max(0, (selectedIdx + 1) * rowH + 4), tooltipMaxTop) : 0;

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-2.5">
        <span className="micro-label">{t('hero.energyBalance')}</span>
        <span className="text-[10.5px] font-mono text-on-variant tabular">{windowLabel}</span>
      </div>

      <div className="relative select-none py-0.5" onClick={(e) => e.stopPropagation()}>
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/15" />
        {buckets.map((b, i) => {
          const leftPct = Math.min(46, (((b.gridW || 0) + (b.dischargeW || 0)) / maxSide) * 45);
          const rightPct = Math.min(46, (((b.loadW || 0) + (b.chargeW || 0) + (b.invW || 0)) / maxSide) * 45);
          const active = selectedIdx === i;
          const showLabel = i % labelEvery === 0;
          return (
            <div
              key={b.startTs}
              onClick={() => onSelect(active ? null : i)}
              className={`relative flex items-center cursor-pointer rounded-sm transition-colors ${active ? 'bg-white/[0.09]' : ''}`}
              style={{ height: rowH }}
            >
              <span className={`w-11 text-[9.5px] font-mono tabular shrink-0 ${active ? 'text-on-surface' : 'text-on-variant/80'}`}>
                {showLabel ? b.label : ''}
              </span>
              <div className="flex-1 flex items-center relative h-full px-8">
                <div className="absolute left-1/2 -translate-x-full h-[6px] rounded-[2px] overflow-hidden flex justify-end" style={{ width: `${leftPct}%` }}>
                  {b.hasData && (
                    <>
                      <div className="h-full bg-ice/80" style={{ flexGrow: b.gridW || 0 }} />
                      <div className="h-full bg-coral/90" style={{ flexGrow: b.dischargeW || 0 }} />
                    </>
                  )}
                </div>
                {active && <span className="absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-champagne shadow-[0_0_6px_#E2C285] z-10" />}
                <div className="absolute left-1/2 h-[6px] rounded-[2px] overflow-hidden flex" style={{ width: `${rightPct}%` }}>
                  {b.hasData && (
                    <>
                      <div className="h-full bg-champagne/85" style={{ flexGrow: b.loadW || 0 }} />
                      <div className="h-full bg-sage/90" style={{ flexGrow: b.chargeW || 0 }} />
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {selectedIdx !== null && buckets[selectedIdx] && (
          <div
            className="absolute left-0 right-0 z-30 flex justify-center pointer-events-none page-enter px-1"
            style={{ top: tooltipTop }}
          >
            <div className="pointer-events-auto w-full max-w-[360px] flex justify-center">
              <ConsumptionTooltip bucket={buckets[selectedIdx]} onClose={() => onSelect(null)} className="w-full max-w-full" />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-x-3.5 gap-y-1.5 text-[10.5px] font-mono text-on-variant mt-4">
        <Legend dot="bg-ice" label={t('metric.grid')} /><Legend dot="bg-coral" label={t('metric.disch')} />
        <Legend dot="bg-champagne" label={t('metric.load')} /><Legend dot="bg-sage" label={t('metric.chg')} />
      </div>
    </div>
  );
}

function Legend({ dot, label }) {
  return <span className="inline-flex items-center gap-1.5"><span className={`w-1.5 h-1.5 rounded-full ${dot}`} />{label}</span>;
}
