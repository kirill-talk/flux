import React from 'react';
import { PARAM_META, GROUP_LABELS, formatParamValue } from '../../../../../shared/params/paramMeta.js';
import { useFluxStore } from '../../../app/FluxContext.jsx';

const GROUP_ORDER = ['power', 'battery', 'grid', 'thermal', 'diag', 'device'];

export function selectVisibleParams({ allExpanded = false, query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  const compact = q.replace(/[_\s-]/g, '');
  if (q) {
    return PARAM_META.filter((m) =>
      m.label.toLowerCase().includes(q) || m.key.toLowerCase().includes(q)
      || m.label.toLowerCase().replace(/[_\s-]/g, '').includes(compact));
  }
  return allExpanded ? PARAM_META : PARAM_META.filter((m) => m.pinned);
}

export default function ParamGroups({ record, allExpanded = false, query = '' }) {
  const visible = selectVisibleParams({ allExpanded, query });
  const { t } = useFluxStore();
  if (!record || !visible.length) {
    return <div className="py-8 text-center text-xs text-on-variant font-mono">{t('logs.noParams')}</div>;
  }

  return (
    <div className="space-y-4">
      {GROUP_ORDER.map((g) => {
        const items = visible.filter((m) => m.group === g);
        if (!items.length) return null;
        return (
          <section key={g}>
            <div className="text-[9.5px] tracking-[0.12em] text-on-variant/75 font-medium uppercase mb-2">{t(`logs.grp.${g}`) === `logs.grp.${g}` ? GROUP_LABELS[g] : t(`logs.grp.${g}`)}</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              {items.map((meta) => {
                const valColor = meta.key === 'soc' || meta.key === 'bmsBatCurrent' ? 'text-sage' : meta.key === 'statusText' ? 'text-champagne' : 'text-on-surface';
                return (
                  <div key={meta.key} className="flex items-baseline justify-between gap-2 border-b border-white/[0.05] py-1.5 min-w-0">
                    <span className="font-mono text-[9.5px] tracking-wide text-on-variant/85 truncate">{meta.label}</span>
                    <span className={`font-mono text-[10.5px] tabular truncate ${valColor}`} title={formatParamValue(meta, record)}>
                      {formatParamValue(meta, record)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
