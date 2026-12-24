import React from 'react';
import ConsumptionTooltip from './ConsumptionTooltip.jsx';
import { useFluxStore } from '../../../app/FluxContext.jsx';

export default function EnergyPulseMobile({ data, selectedIdx, onSelect, windowLabel }) {
  const { t } = useFluxStore();
  const buckets = data?.buckets || [];
  const maxSide = Math.max(500, ...buckets.filter((b) => b.hasData).map((b) => Math.max((b.gridW || 0) + (b.dischargeW || 0), (b.loadW || 0) + (b.chargeW || 0) + (b.invW || 0))));
  const stepH = buckets.length > 30 ? 7 : 14;

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3">
        <span className="micro-label">{t('hero.energyBalance')}</span>
        <span className="text-[10.5px] font-mono text-on-variant tabular">{windowLabel}</span>
      </div>

      <div className="relative select-none py-1" onClick={(e) => e.stopPropagation()}>
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/15" />
        {buckets.map((b, i) => {
          const leftPct = Math.min(48, (((b.gridW || 0) + (b.dischargeW || 0)) / maxSide) * 46);
          const rightPct = Math.min(48, (((b.loadW || 0) + (b.chargeW || 0) + (b.invW || 0)) / maxSide) * 46);
          const active = selectedIdx === i;
          return (
            <div
              key={b.startTs}
              onClick={() => onSelect(active ? null : i)}
              className={`relative flex items-center cursor-pointer rounded-sm ${active ? 'bg-white/[0.07]' : ''}`}
              style={{ height: stepH + 2 }}
            >
              <span className="w-10 text-[9px] font-mono text-on-variant/80 tabular shrink-0">
                {i % 6 === 0 ? b.label : ''}
              </span>
              <div className="flex-1 flex items-center relative h-full px-10">
                {/* Left half = supply (Grid blue + Disch coral) */}
                <div className="absolute left-1/2 -translate-x-full h-[6px] rounded-[2px] overflow-hidden flex justify-end" style={{ width: `${leftPct}%` }}>
                  {b.hasData && (
                    <>
                      <div className="h-full bg-ice/80" style={{ flexGrow: b.gridW || 0 }} />
                      <div className="h-full bg-coral/90" style={{ flexGrow: b.dischargeW || 0 }} />
                    </>
                  )}
                </div>
                {active && <span className="absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-champagne shadow-[0_0_6px_#E2C285]" />}
                {/* Right half = outflow (Load champagne + Charge sage) */}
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
      </div>

      {selectedIdx !== null && buckets[selectedIdx] && (
        <div className="mt-3 flex justify-center">
          <ConsumptionTooltip bucket={buckets[selectedIdx]} onClose={() => onSelect(null)} />
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-3 text-[10px] font-mono text-on-variant mt-4">
        <Legend dot="bg-ice" label={t('metric.grid')} /><Legend dot="bg-coral" label={t('metric.disch')} />
        <Legend dot="bg-champagne" label={t('metric.load')} /><Legend dot="bg-sage" label={t('metric.chg')} />
      </div>
    </div>
  );
}

function Legend({ dot, label }) {
  return <span className="inline-flex items-center gap-1.5"><span className={`w-1.5 h-1.5 rounded-full ${dot}`} />{label}</span>;
}
