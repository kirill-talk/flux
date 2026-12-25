import test from 'node:test';
import assert from 'node:assert/strict';
import { assembleLiveModel } from '../../shared/liveModel.js';
import { computeLiveBalance } from '../../shared/energy/seriesParse.js';

test('grid charging efficiency uses rectifier input (prec), not home load share', () => {
  // Real dongle snapshot 2026-12-25 13:23:22 (GRID CHARGING):
  // grid 1712 W, prec 1379 W, pCharge 1253 W, load 333 W, loss 126 W, vGrid 211.8 V.
  const live = assembleLiveModel({
    source: 'dongle', isGridOnline: true, vGrid: 211.8, fGrid: 50,
    pCharge: 1253, pDisCharge: 0, pinv: 0, prec: 1379, pToUser: 1712, pToGrid: 0,
    consumptionPower: 333, peps: 0, vBat: 50.7, iBat: 25.4, soc: 90, tinner: 29, batCapacity: 150,
  });
  const b = live.balance;

  assert.equal(b.pillLabel, 'GRID CHARGING');
  assert.equal(b.homeW, 333);
  assert.equal(b.lossW, 126);
  assert.equal(b.energyBalanceW, 1712);
  assert.equal(b.efficiencyPct, 90.9); // 1253 / 1379 = 90.86%, not 333 / 459 = 72.5%
  assert.equal(b.gridVoltageV, 211.8); // canonical vGrid must be used when vacr is absent
  assert.equal(b.gridFreqHz, 50);

  // Without prec (fallback): net power into charger branch = gridImport - home = 1379 W.
  const noPrec = computeLiveBalance({
    isGridOnline: true, vGrid: 211.8, pToUser: 1712, pCharge: 1253, consumptionPower: 333, prec: 0,
  });
  assert.equal(noPrec.efficiencyPct, 90.9);
  assert.equal(noPrec.lossW, 126);
});

test('battery EPS discharge efficiency is DC->AC conversion, bypass shows pass-through efficiency', () => {
  // Real EPS sample: battery DC 525 W, load 493 W -> 93.9% conversion efficiency.
  const eps = assembleLiveModel({
    source: 'dongle', isGridOnline: false, vGrid: 0, fGrid: 0,
    pCharge: 0, pDisCharge: 525, pToUser: 0, pToGrid: 0,
    consumptionPower: 493, peps: 493, vBat: 50.2, soc: 80, batCapacity: 150,
  }).balance;
  assert.equal(eps.efficiencyPct, 93.9);
  assert.equal(eps.lossW, 32);
  assert.equal(eps.energyBalanceW, 525);
  assert.equal(eps.gridVoltageV, 0);

  // Pure grid bypass falls back to system pass-through efficiency (216 / (216 + 40)).
  const bypass = computeLiveBalance({
    isGridOnline: true, vGrid: 218.3, fGrid: 50, pToUser: 256, pCharge: 0, pDisCharge: 0,
    consumptionPower: 216, prec: 40,
  });
  assert.equal(bypass.efficiencyPct, 84.4);
  assert.equal(bypass.lossW, 40);
  assert.equal(bypass.energyBalanceW, 256);
});
