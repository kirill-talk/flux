import React from 'react';
import { Info } from 'lucide-react';
import { useFluxStore } from '../../../app/FluxContext.jsx';

const COLORS = ['#66B89A', '#7BB8D4', '#E2C285'];

/** Borderless 3x Dyness B4850 strip from Mobile Diagnostics Stitch mockup. */
export default function BatteryPackStrip({ health, onInfo }) {
  const { t } = useFluxStore();
  if (!health || !health.modules?.length) return null;
  const mods = health.modules.slice(0, 3);
  const totalKwh = Math.round(mods.reduce((s, m) => s + (Number(m.kwh) || 0), 0)) || Math.round(health.totalDisChgKwh || 0);

  return (
    <section className="w-full flex flex-col shrink-0" aria-label={health.model || '3× Dyness B4850'}>
      <div className="flex items-center justify-between mb-2">
        <button type="button" onClick={onInfo} className="inline-flex items-center gap-1.5 font-label text-[9.5px] text-on-variant uppercase tracking-[0.12em] hover:text-on-surface transition-colors">
          <span>{health.model || '3× Dyness B4850'}</span>
          <Info size={11} className="text-on-variant/70" />
        </button>
        <span className="font-label text-[9.5px] text-on-variant tabular-nums">
          {t('diag.avgSoh')} {health.avgSoh}% · {totalKwh} kWh
        </span>
      </div>

      <div className="grid grid-cols-3 gap-4 items-start">
        {mods.map((m, i) => (
          <div key={m.id} className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-baseline justify-between font-label text-[10px] tabular-nums">
              <span style={{ color: COLORS[i] }} className="font-medium">{m.id}</span>
              <span className="text-on-surface">{m.soh}%</span>
            </div>
            <div className="w-full h-[3px] rounded-full bg-[#1D222A] overflow-hidden">
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, Number(m.soh) || 0)}%`, background: COLORS[i] }} />
            </div>
            <span className="font-label text-[8.5px] text-on-variant tabular-nums whitespace-nowrap">{m.cycles} {t('diag.cycShort')} · {Math.round(Number(m.kwh) || 0)} kWh</span>
          </div>
        ))}
      </div>
    </section>
  );
}
