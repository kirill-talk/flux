import React from 'react';
import { timeHM, fmtInt } from '../../../shared/utils/format.js';
import { isBatteryModeRow, rowModeLabel } from './RecordInspector.jsx';
import { useFluxStore } from '../../../app/FluxContext.jsx';

export default function StreamTable({ rows = [], selectedTime, onSelect }) {
  const { t, lang } = useFluxStore();
  return (
    <div className="w-full h-full overflow-x-auto">
      <table className="w-full h-full text-left border-collapse">
        <thead>
          <tr className="text-[9.5px] font-label tracking-wider uppercase text-on-variant/75 border-b border-white/10">
            <th className="py-2.5 pl-3 font-medium">{t('logs.colTime')}</th>
            <th className="py-2.5 font-medium">{t('logs.colMode')}</th>
            <th className="py-2.5 font-medium">{t('logs.colSolar')}</th>
            <th className="py-2.5 font-medium">{t('logs.colBattery')}</th>
            <th className="py-2.5 font-medium">{t('logs.colGridEps')}</th>
            <th className="py-2.5 font-medium text-right">{t('logs.colLoad')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const active = r.time === selectedTime;
            const bat = isBatteryModeRow(r);
            const vEpsOrGrid = bat ? (r.vepsr || r.vacr) : r.vacr;
            return (
              <tr
                key={r.time}
                onClick={() => onSelect(r)}
                className={`cursor-pointer transition-colors duration-state-change ${active ? 'bg-white/[0.055]' : 'hover:bg-white/[0.025]'}`}
                style={active ? { boxShadow: 'inset 2px 0 0 #E2C285' } : undefined}
              >
                <td className="py-2.5 pl-3 font-mono text-xs text-on-surface tabular">{String(r.time || '').split(' ')[1] || timeHM(r.time)}</td>
                <td className="py-2.5 text-xs font-medium">
                  <span className={`inline-flex items-center gap-1.5 ${bat ? 'text-champagne' : 'text-on-variant'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${bat ? 'bg-champagne' : 'bg-muted'}`} />
                    {rowModeLabel(r, lang)}
                  </span>
                </td>
                <td className="py-2.5 font-mono text-xs text-on-variant tabular">{fmtInt(r.ppv || 0)} W</td>
                <td className="py-2.5 font-mono text-xs text-sage tabular">{String(r.soc).replace('%', '')}% · {r.vBat}V</td>
                <td className="py-2.5 font-mono text-xs text-on-surface tabular">{Number(vEpsOrGrid || 0).toFixed(1)} V</td>
                <td className="py-2.5 font-mono text-xs text-ice text-right pr-1 tabular">{r.pLoad || r.peps || 0} W</td>
              </tr>
            );
          })}
          {!rows.length && (
            <tr><td colSpan={6} className="py-10 text-center text-xs text-on-variant font-mono">{t('logs.noRecordsDate')}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
