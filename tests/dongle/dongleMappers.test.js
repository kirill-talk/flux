import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDongleSnapshot } from '../../src/api/dongle/dongleMappers.js';
import { getTimeInfo } from '../../shared/timeInfo.js';
import { PARAM_META, PINNED_COUNT } from '../../shared/params/paramMeta.js';

test('mockup power balance, 85.5% efficiency, grid voltage and 6.12 kWh usable energy match register decoding', () => {
  const buf = Buffer.alloc(240);
  const setU16 = (idx, v) => buf.writeUInt16LE(v, idx * 2);
  setU16(0, 0x40); // status hex
  setU16(4, 504); // 50.4 V
  setU16(5, 100); // 100% SOC
  setU16(12, 2267); // 226.7 V grid
  setU16(15, 5000); // 50.00 Hz
  setU16(24, 354); // peps = 354 W home load
  setU16(27, 392); // pToUser = 392 W grid input
  setU16(11, 22); // pDisCharge = 22 W (discharge)
  setU16(64, 30); // tinner = 30 C
  setU16(97, 150); // 150 Ah pack -> 7.2 kWh nominal -> 6.12 kWh usable
  setU16(95, 0x02); // discharge status

  const timeInfo = getTimeInfo(120, Date.UTC(2026, 11, 24, 12, 21, 28));
  const snap = buildDongleSnapshot(buf, timeInfo, 'TESTSN001');
  const b = snap.live.balance;

  assert.equal(snap.live.vBat, 50.4);
  assert.equal(snap.live.vGrid, 226.7);
  assert.equal(b.homeW, 354);
  assert.equal(b.gridImportW, 392);
  assert.equal(b.batDischargeW, 22);
  assert.equal(b.batBalanceW, -22);
  assert.equal(b.lossW, 60);
  assert.equal(b.energyBalanceW, 414);
  assert.equal(b.efficiencyPct, 85.5); // bypass pass-through: 354 / (354 + 60)
  assert.equal(b.gridVoltageV, 226.7);
  assert.equal(b.gridFreqHz, 50);
  assert.equal(b.usableKwh, 6.12);
  assert.equal(b.pillLabel, 'BYPASS MODE');
  assert.equal(snap.live.source, 'dongle');
  assert.equal(snap.isGridOnline, true);

  for (const meta of PARAM_META) assert.ok(meta.key in snap.tableRow, `missing key ${meta.key}`);
  assert.equal(Object.keys(PARAM_META).length, 90);
  assert.equal(PARAM_META.length, 90);
  assert.equal(PINNED_COUNT, 22);
});
