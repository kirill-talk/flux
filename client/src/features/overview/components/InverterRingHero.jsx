import React from 'react';
import RingGauge from '../../../shared/ui/RingGauge.jsx';
import { useFluxStore } from '../../../app/FluxContext.jsx';

export default function InverterRingHero({ d, size = 'clamp(200px, 22vw, 324px)', compact = false }) {
  const { t } = useFluxStore();
  const soc = d?.soc ?? 0;
  const eff = d?.efficiencyPct ?? 0;
  const pill = d ? (d.pillLabel || 'STANDBY') : '···';
  const lossText = d?.lossW !== undefined ? `~${d.lossW} W ${t('hero.loss')}` : `— W ${t('hero.loss')}`;
  const tempText = d ? `${d.tempC ?? 0}°C` : '—';
  const ringColor = d?.colorToken === 'coral' ? '#E58E82' : '#66B89A';

  return (
    <RingGauge
      size={size}
      outerPct={soc}
      outerColor={ringColor}
      innerPct={eff}
      innerColor="#E2C285"
      accentArc={d?.isGridOnline}
      innerTrackColor="#1D222A"
      innerStroke={6}
      innerRadius={122}
    >
      <span className={`font-label uppercase tracking-wider text-on-variant ${compact ? 'text-[9px]' : 'text-[11px]'}`}>{t('hero.inverter')}</span>
      <div className={`${compact ? 'text-[26px]' : 'text-[42px]'} font-display font-normal tracking-tight text-on-surface tabular leading-none my-1`}>
        {eff ? `${eff}%` : '—'}
      </div>
      <span className={`glass-pill rounded-full ${compact ? 'px-2.5 py-0.5 text-[8px]' : 'px-3.5 py-1 text-[10.5px]'} font-label uppercase tracking-wider text-on-surface border border-white/10`}>
        {pill}
      </span>
      <span className={`${compact ? 'text-[8.5px]' : 'text-[11.5px]'} font-mono text-on-variant mt-2 tabular whitespace-nowrap`}>
        {compact ? `~${d?.lossW ?? 0} W · ${tempText}` : `${lossText} · ${tempText}`}
      </span>
    </RingGauge>
  );
}
