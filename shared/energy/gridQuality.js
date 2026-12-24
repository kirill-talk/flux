const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

export function extractGridSample(item) {
  if (!item) return null;
  const ts = item.ts !== undefined ? Number(item.ts) : new Date(String(item.time).replace(/-/g, '/')).getTime();
  if (!Number.isFinite(ts)) return null;

  let vGrid = null;
  if (item.gridVoltageV !== undefined) {
    vGrid = num(item.gridVoltageV);
  } else {
    const rawVac = num(item.vacr);
    if (rawVac > 50) vGrid = rawVac > 500 ? rawVac / 10 : rawVac;
  }
  const isGrid = vGrid !== null && vGrid > 50;

  let freq = 0;
  if (item.gridFreqHz !== undefined) freq = num(item.gridFreqHz);
  else if (item.frequency !== undefined) freq = num(item.frequency);
  else {
    const rawFac = num(item.fac);
    freq = rawFac > 1000 ? rawFac / 100 : rawFac;
  }
  return { ts, time: item.time, v: isGrid ? vGrid : null, freq: isGrid ? freq : 0, soc: num(String(item.soc ?? '').replace('%', '')) };
}

export function computeGridQualityStats(items, { nominalV = 230, underVoltageV = 210 } = {}) {
  const points = (items || []).map(extractGridSample).filter(Boolean).sort((a, b) => a.ts - b.ts);
  const onGrid = points.filter((p) => p.v !== null);
  if (onGrid.length === 0) {
    return { avgVoltage: null, deviationPct: null, minV: null, minAt: null, maxV: null, maxAt: null, freqAvg: null, freqDrift: null, underVoltageSec: 0, underVoltageEvents: 0, nominalV };
  }

  let sumV = 0;
  let sumF = 0;
  let minV = Infinity;
  let maxV = -Infinity;
  let minAt = null;
  let maxAt = null;
  let minF = Infinity;
  let maxF = -Infinity;
  let underSec = 0;
  let underEvents = 0;
  let prevBelow = false;

  for (let i = 0; i < onGrid.length; i++) {
    const p = onGrid[i];
    sumV += p.v;
    sumF += p.freq;
    if (p.v < minV) { minV = p.v; minAt = p.time; }
    if (p.v > maxV) { maxV = p.v; maxAt = p.time; }
    if (p.freq > 0) { minF = Math.min(minF, p.freq); maxF = Math.max(maxF, p.freq); }

    const below = p.v < underVoltageV;
    if (below && !prevBelow) underEvents += 1;
    prevBelow = below;
    if (below) {
      const next = onGrid[i + 1];
      let dt = 60;
      if (next) {
        const diff = Math.round((next.ts - p.ts) / 1000);
        dt = diff > 0 && diff <= 1800 ? diff : 60;
      }
      underSec += dt;
    }
  }

  const avgV = sumV / onGrid.length;
  const avgF = sumF / onGrid.length;
  const freqDrift = Number.isFinite(minF) && maxF >= minF ? (maxF - minF) / 2 : 0;
  const fmtTime = (str) => (str && str.includes(' ') ? str.split(' ')[1].slice(0, 5) : str);

  return {
    avgVoltage: Math.round(avgV * 10) / 10,
    deviationPct: Math.round(((avgV - nominalV) / nominalV) * 1000) / 10,
    minV: Math.round(minV * 10) / 10,
    minAt: fmtTime(minAt),
    maxV: Math.round(maxV * 10) / 10,
    maxAt: fmtTime(maxAt),
    freqAvg: Math.round(avgF * 100) / 100,
    freqDrift: Math.round(freqDrift * 100) / 100,
    underVoltageSec: underSec,
    underVoltageEvents: underEvents,
    nominalV,
  };
}
