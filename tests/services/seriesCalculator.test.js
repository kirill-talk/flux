import test from 'node:test';
import assert from 'node:assert/strict';
import { buildConsumptionSeries, chooseBucketSec } from '../../server/services/seriesCalculator.js';
import { parseLocalTimeToTs } from '../../shared/timeInfo.js';
import { computeGridQualityStats } from '../../shared/energy/gridQuality.js';

test('grid quality stats read frequency from unified point frequency field', () => {
  const t0 = parseLocalTimeToTs('2026-12-24 15:00:00', 120);
  const stats = computeGridQualityStats([
    { ts: t0, time: '2026-12-24 15:00:00', gridVoltageV: 229.8, frequency: 50.02, soc: 80 },
    { ts: t0 + 60000, time: '2026-12-24 15:01:00', gridVoltageV: 230.2, frequency: 49.98, soc: 80 },
  ]);
  assert.equal(stats.freqAvg, 50);
  assert.equal(stats.freqDrift, 0.02);
});

test('consumption buckets and cost formula match mockup (1525W * 0.5h * 4.32 = 3.29 UAH)', () => {
  assert.equal(chooseBucketSec(1), 1800);
  assert.equal(chooseBucketSec(7), 21600);
  assert.equal(chooseBucketSec(30), 86400);

  const t0 = parseLocalTimeToTs('2026-12-24 15:00:00', 120);
  const pts = [
    { ts: t0, consumption: 680, batteryCharge: 780, batteryDischarge: 0, gridImport: 1525, solarPv: 0, soc: 64, isGridOnline: true },
    { ts: t0 + 10 * 60 * 1000, consumption: 680, batteryCharge: 780, batteryDischarge: 0, gridImport: 1525, solarPv: 0, soc: 68, isGridOnline: true },
  ];
  const res = buildConsumptionSeries(pts, { fromDate: '2026-12-24', toDate: '2026-12-24', tzOffsetMinutes: 120 });
  assert.equal(res.buckets.length, 48);
  const idx = res.buckets.findIndex((b) => b.label === '15:00');
  const slot = res.buckets[idx];
  assert.equal(slot.rangeLabel, '15:00 – 15:30');
  assert.equal(slot.gridW, 1525);
  assert.equal(slot.loadW, 680);
  assert.equal(slot.chargeW, 780);
  assert.equal(slot.socDelta, 4);
  assert.equal(slot.costUah, 3.29); // 1.525 kW * 0.5 h = 0.7625 kWh * 4.32 = 3.294
});

test('7D consumption buckets and axes use dates instead of hours', async () => {
  const { analyzePowerSourceHistory } = await import('../../shared/energy/sourceHistory.js');
  const { buildTimeAxisTicks } = await import('../../client/src/shared/utils/axisTime.js');
  const start = parseLocalTimeToTs('2026-12-18 00:00:00', 120);
  const pts = [];
  for (let h = 0; h < 7 * 24; h += 3) {
    const ts = start + h * 3600000;
    pts.push({ ts, time: `2026-12-${String(18 + Math.floor(h / 24)).padStart(2, '0')} ${String(h % 24).padStart(2, '0')}:00:00`, isGridOnline: Math.floor(h / 5) % 2 === 0, soc: 80 });
  }
  const res = buildConsumptionSeries(pts, { fromDate: '2026-12-18', toDate: '2026-12-24', tzOffsetMinutes: 120 });
  assert.equal(res.buckets.length, 28);
  assert.equal(res.buckets[0].label, '18.12');
  assert.match(res.buckets[0].rangeLabel, /18\.12/);
  assert.equal(new Set(res.buckets.map((b) => b.label)).size, 7);

  const ticks = buildTimeAxisTicks(start, start + 7 * 86400000, 7, false, 120);
  assert.equal(ticks.length, 7);
  for (const tk of ticks) assert.match(tk.label, /^\d{2}\.\d{2}$/);

  const hist = analyzePowerSourceHistory(pts, '2026-12-18', { nowMs: start + 7 * 86400000, tzOffsetMinutes: 120 });
  assert.ok(hist.intervals.length > 10);
  for (const iv of hist.intervals) {
    assert.ok(iv.durationSec > 0, 'interval duration must be positive across midnights');
    assert.match(iv.date, /^\d{4}-\d{2}-\d{2}$/);
  }
});
