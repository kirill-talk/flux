import React from 'react';
import { timeHM, fmtInt } from '../../../shared/utils/format.js';
import { isBatteryModeRow, rowModeLabel } from './RecordInspector.jsx';

export default function StreamTable({ rows = [], selectedTime, onSelect }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="text-[9.5px] tracking-wider uppercase text-on-variant/75 border-b border-white/10">
            <th className="py-2.5 pl-3 font-medium">Time</th>
            <th className="py-2.5 font-medium">Mode</th>
            <th className="py-2.5 font-medium">Solar</th>
            <th className="py-2.5 font-medium">Battery</th>
            <th className="py-2.5 font-medium">Grid / EPS</th>
            <th className="py-2.5 font-medium text-right">Load</th>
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
                className={`cursor-pointer transition ${active ? 'bg-white/[0.055]' : 'hover:bg-white/[0.025]'}`}
                style={active ? { boxShadow: 'inset 2px 0 0 #E2C285' } : undefined}
              >
                <td className="py-3.5 pl-3 font-mono text-xs text-on-surface tabular">{String(r.time || '').split(' ')[1] || timeHM(r.time)}</td>
                <td className="py-3.5 text-xs font-medium">
                  <span className={`inline-flex items-center gap-1.5 ${bat ? 'text-champagne' : 'text-on-variant'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${bat ? 'bg-champagne' : 'bg-muted'}`} />
                    {rowModeLabel(r)}
                  </span>
                </td>
                <td className="py-3.5 font-mono text-xs text-on-variant tabular">{fmtInt(r.ppv || 0)} W</td>
                <td className="py-3.5 font-mono text-xs text-sage tabular">{String(r.soc).replace('%', '')}% · {r.vBat}V</td>
                <td className="py-3.5 font-mono text-xs text-on-surface tabular">{Number(vEpsOrGrid || 0).toFixed(1)} V</td>
                <td className="py-3.5 font-mono text-xs text-ice text-right pr-1 tabular">{r.pLoad || r.peps || 0} W</td>
              </tr>
            );
          })}
          {!rows.length && (
            <tr><td colSpan={6} className="py-10 text-center text-xs text-on-variant font-mono">No records for this date</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
