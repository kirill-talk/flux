import { usePublicLive, useScheduleQuery, useNow } from '../../../shared/hooks/useFluxQueries.js';
import { fmtShortDur, fmtTildeDur } from '../../../shared/utils/format.js';
import { useFluxStore } from '../../../app/FluxContext.jsx';

export function useOverviewModel() {
  const live = usePublicLive();
  const sched = useScheduleQuery();
  const now = useNow(1000);
  const { t, settings } = useFluxStore();
  const lang = settings.lang || 'en';
  const d = live.data || null;

  const elapsed = live.dataUpdatedAt ? Math.max(0, Math.floor((now - live.dataUpdatedAt) / 1000)) : 0;
  const sessionSec = d?.powerSource ? (d.powerSource.durationSec || 0) + elapsed : 0;
  const onGrid = d ? Boolean(d.isGridOnline) : true;

  const gridSec = d?.dailyGridSec || 0;
  const batSec = d?.dailyBatterySec || 0;
  const dailyTotal = gridSec + batSec;
  const gridPct = dailyTotal > 0 ? (gridSec / dailyTotal) * 100 : (onGrid ? 100 : 0);
  const batPct = dailyTotal > 0 ? (batSec / dailyTotal) * 100 : (onGrid ? 0 : 100);

  const charging = d?.batteryState === 'charging';
  const flowW = charging ? (d?.batChargeW || 0) : (d?.batDischargeW || 0);
  const flowArrow = charging ? '↓' : d?.batteryState === 'discharging' ? '↑' : '•';
  const flowTone = charging ? 'text-sage' : d?.batteryState === 'discharging' ? 'text-champagne' : 'text-on-variant';
  const flowText = `${flowArrow} ${Math.round(flowW)} W`;

  let runtimeLabel = t('hero.estRuntime');
  let runtimeValue = fmtTildeDur(d?.estimatedRuntimeSec, lang);
  let runtimeSub = '';
  const fmtUntil = (sec) => {
    const dt = new Date(now + sec * 1000);
    return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  };
  if (charging && d?.estimatedFullSec) {
    runtimeLabel = t('hero.timeToFull');
    runtimeValue = fmtTildeDur(d.estimatedFullSec, lang);
    runtimeSub = `100% SOC · ${t('hero.until')} ~${fmtUntil(d.estimatedFullSec)}`;
  } else if (d?.estimatedRuntimeSec) {
    runtimeSub = `${t('hero.toCutoff')} · ${t('hero.until')} ~${fmtUntil(d.estimatedRuntimeSec)}`;
  } else {
    runtimeValue = '—';
    runtimeSub = d ? (onGrid ? t('hero.gridOnlineNote') : t('hero.lowDischarge')) : '';
  }

  return {
    d, now, live, schedule: sched.data, t, settings, lang, isEn: settings.lang === 'en',
    onGrid, sessionSec, gridSec, batSec, gridPct, batPct,
    charging, flowW, flowText, flowTone, flowArrow,
    runtime: { label: runtimeLabel, value: runtimeValue, sub: runtimeSub },
    gridLabel: d?.dailyGridSec != null ? fmtShortDur(gridSec, lang) : '—',
    batLabel: d?.dailyBatterySec != null ? fmtShortDur(batSec, lang) : '—',
  };
}
