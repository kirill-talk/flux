import React from 'react';
import { X } from 'lucide-react';

export default function ConsumptionTooltip({ bucket, onClose }) {
  if (!bucket) return null;
  return (
    <div
      className="glass-panel rounded-xl p-4 w-[344px] min-w-[320px] max-w-[calc(100vw-32px)] text-xs z-20 shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3 font-mono text-[11.5px] text-on-surface tabular whitespace-nowrap">
        <span className="whitespace-nowrap">{bucket.rangeLabel}</span>
        <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
          <span className="text-on-surface font-medium">{Number(bucket.costUah || 0).toFixed(2)} ₴</span>
          {onClose && <button type="button" onClick={onClose} className="text-on-variant hover:text-on-surface"><X size={14} /></button>}
        </div>
      </div>
      <div className="text-[10px] font-mono text-on-variant mt-1 whitespace-nowrap">
        SOC <span className="text-on-surface">{bucket.soc ?? '—'}%</span> <span className="text-sage ml-1.5">{bucket.socDelta >= 0 ? `+${bucket.socDelta}%` : `${bucket.socDelta}%`}</span>
      </div>

      <div className="mt-3 pt-2.5 border-t border-white/10 grid grid-cols-2 gap-4 font-mono text-[11px]">
        <div>
          <div className="text-[9.5px] tracking-wider text-on-variant uppercase mb-1.5">Supply</div>
          <Row dot="bg-ice" label="Grid" value={`${bucket.gridW || 0} W`} />
          <Row dot="bg-coral" label="Disch" value={`${bucket.dischargeW || 0} W`} />
        </div>
        <div>
          <div className="text-[9.5px] tracking-wider text-on-variant uppercase mb-1.5">Outflow</div>
          <Row dot="bg-champagne" label="Load" value={`${bucket.loadW || 0} W`} />
          <Row dot="bg-sage" label="Chg" value={`${bucket.chargeW || 0} W`} />
          <Row dot="bg-muted" label="Inv" value={`${bucket.invW || 0} W`} />
        </div>
      </div>
    </div>
  );
}

function Row({ dot, label, value }) {
  return (
    <div className="flex items-center justify-between gap-2 py-0.5 whitespace-nowrap">
      <span className="inline-flex items-center gap-1.5 text-on-variant shrink-0"><span className={`w-1.5 h-1.5 rounded-full ${dot}`} />{label}</span>
      <span className="text-on-surface tabular ml-auto">{value}</span>
    </div>
  );
}
