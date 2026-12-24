import React from 'react';
import { timeHM } from '../../../shared/utils/format.js';

export default function LogsTableView({ rows = [] }) {
  const cols = [
    ['Time', (r) => timeHM(r.time)], ['Mode', (r) => r.statusText || '—'], ['SOC', (r) => `${String(r.soc).replace('%', '')}%`],
    ['V_BAT', (r) => `${r.vBat} V`], ['I_BAT', (r) => `${r.bmsBatCurrent} A`], ['P_PV', (r) => `${r.ppv} W`],
    ['P_CHG', (r) => `${r.pCharge} W`], ['P_DIS', (r) => `${r.pDisCharge} W`], ['V_GRID', (r) => `${r.vacr} V`],
    ['F_GRID', (r) => `${r.fac} Hz`], ['V_EPS', (r) => `${r.vepsr} V`], ['P_LOAD', (r) => `${r.pLoad} W`], ['T_IN', (r) => `${r.tinner}°C`],
  ];
  return (
    <div className="w-full overflow-x-auto border border-white/[0.08] rounded-xl">
      <table className="w-full text-left border-collapse whitespace-nowrap">
        <thead className="bg-surface-low/80">
          <tr className="text-[9.5px] tracking-wider uppercase text-on-variant">
            {cols.map(([h]) => <th key={h} className="py-2.5 px-3 font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody className="font-mono text-xs text-on-surface tabular">
          {rows.map((r) => (
            <tr key={r.time} className="border-t border-white/[0.05] hover:bg-white/[0.03]">
              {cols.map(([h, fn]) => <td key={h} className="py-2.5 px-3">{fn(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <div className="py-8 text-center text-xs text-on-variant">No records found</div>}
    </div>
  );
}
