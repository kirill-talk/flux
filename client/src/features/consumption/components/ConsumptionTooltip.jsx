import React from 'react';
import { X } from 'lucide-react';
import { useFluxStore } from '../../../app/FluxContext.jsx';

export default function ConsumptionTooltip({ bucket, onClose, className = '' }) {
  const { t } = useFluxStore();
  if (!bucket) return null;
  return (
    <div
      className={`tooltip-solid rounded-xl p-4 w-[360px] max-w-full text-xs z-20 page-enter ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3 font-mono text-[13.5px] font-medium text-on-surface tabular whitespace-nowrap">
        <span className="whitespace-nowrap truncate">{bucket.rangeLabel}</span>
        <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
          <span className="text-on-surface font-semibold text-[14px]">{Number(bucket.costUah || 0).toFixed(2)} ₴</span>
          {onClose && <button type="button" onClick={onClose} aria-label="Close" className="text-on-variant hover:text-on-surface transition-colors p-0.5 -m-0.5"><X size={16} /></button>}
        </div>
      </div>
      <div className="text-[12px] font-mono text-on-variant mt-1.5 whitespace-nowrap">
        SOC <span className="text-on-surface font-medium">{bucket.soc ?? '—'}%</span>
        <span className={`ml-2 ${(bucket.socDelta || 0) >= 0 ? 'text-sage' : 'text-coral'}`}>
          {bucket.socDelta >= 0 ? `+${bucket.socDelta}%` : `${bucket.socDelta}%`}
        </span>
      </div>

      <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-2 gap-4 font-mono text-[13px]">
        <div>
          <div className="text-[10.5px] tracking-wider text-on-variant uppercase mb-2 whitespace-nowrap">{t('cons.supply')}</div>
          <Row dot="bg-ice" label={t('metric.grid')} value={`${bucket.gridW || 0} W`} />
          <Row dot="bg-coral" label={t('metric.disch')} value={`${bucket.dischargeW || 0} W`} />
        </div>
        <div>
          <div className="text-[10.5px] tracking-wider text-on-variant uppercase mb-2 whitespace-nowrap">{t('cons.outflow')}</div>
          <Row dot="bg-champagne" label={t('metric.load')} value={`${bucket.loadW || 0} W`} />
          <Row dot="bg-sage" label={t('metric.chg')} value={`${bucket.chargeW || 0} W`} />
          <Row dot="bg-muted" label={t('metric.inv')} value={`${bucket.invW || 0} W`} />
        </div>
      </div>
    </div>
  );
}

function Row({ dot, label, value }) {
  return (
    <div className="flex items-center justify-between gap-2 py-1 whitespace-nowrap">
      <span className="inline-flex items-center gap-1.5 text-on-variant shrink-0"><span className={`w-2 h-2 rounded-full ${dot}`} />{label}</span>
      <span className="text-on-surface font-medium tabular ml-auto">{value}</span>
    </div>
  );
}
