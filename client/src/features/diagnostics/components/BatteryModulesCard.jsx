import React from 'react';
import { X, Battery } from 'lucide-react';
import { useFluxStore } from '../../../app/FluxContext.jsx';

export default function BatteryModulesCard({ health, onClose, inline = false }) {
  const { t } = useFluxStore();
  if (!health) return null;
  const modules = health.modules || [];
  return (
    <div className={inline ? 'py-2 border-t border-white/10' : 'glass-panel rounded-xl p-5 w-[340px] max-w-full shadow-2xl'}>
      <div className="flex items-center justify-between mb-4">
        <div className="text-sm font-medium text-on-surface">{health.model || '3× Dyness B4850'}</div>
        {onClose && <button type="button" onClick={onClose} className="p-1 text-on-variant hover:text-on-surface"><X size={15} /></button>}
      </div>

      <div className="grid grid-cols-3 gap-2 pb-4 border-b border-white/10">
        <div>
          <div className="micro-label text-[9px]">{t('diag.avgSoh')}</div>
          <div className="text-[20px] font-medium text-sage tabular mt-0.5">{health.avgSoh}%</div>
        </div>
        <div>
          <div className="micro-label text-[9px]">{t('diag.avgCycles')}</div>
          <div className="text-[20px] font-medium text-on-surface tabular mt-0.5">{health.avgCycles}</div>
        </div>
        <div>
          <div className="micro-label text-[9px]">{t('diag.dischKwh')}</div>
          <div className="text-[20px] font-medium text-on-surface tabular mt-0.5">{Math.round(health.totalDisChgKwh || 0)} <span className="text-xs text-on-variant">kWh</span></div>
        </div>
      </div>

      <div className="mt-3 space-y-3.5">
        {modules.map((m, i) => {
          const barColor = i === 0 ? '#8CCDB9' : i === 1 ? '#8FC5E8' : '#E2C285';
          return (
            <div key={m.id}>
              <div className="flex items-center justify-between text-xs tabular">
                <span className="inline-flex items-center gap-2 text-on-surface">
                  <Battery size={12} style={{ color: barColor }} />
                  <span className="font-mono font-semibold">{m.id}</span>
                  {m.commissionLabel && <span className="text-on-variant font-mono text-[11px] ml-2">{m.commissionLabel}</span>}
                </span>
                <span className="font-mono text-on-surface">{m.soh}%</span>
              </div>
              <div className="w-full h-[3px] bg-white/10 rounded-full mt-2 overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, Number(m.soh))}%`, background: barColor }} />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-on-variant mt-1 tabular">
                <span>{m.cycles} {t('diag.cyclesWord')}</span><span>{m.kwh} kWh</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
