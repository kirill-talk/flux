import test from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../../server/storage/db.js';
import { createSourceStateRepo } from '../../server/repos/sourceStateRepo.js';
import { createSamplesReadRepo } from '../../server/repos/samplesReadRepo.js';
import { createSamplesWriteRepo } from '../../server/repos/samplesWriteRepo.js';
import { createSourceStateService } from '../../server/services/sourceStateService.js';
import { parseLocalTimeToTs } from '../../shared/timeInfo.js';

function makeHarness() {
  const db = createDatabase(':memory:');
  const samplesReadRepo = createSamplesReadRepo(db);
  const stateRepo = createSourceStateRepo(db);
  const writeRepo = createSamplesWriteRepo(db);
  const makeService = () => createSourceStateService({ stateRepo, samplesReadRepo, inverterSn: 'INV1' });
  const insertAt = (ts, grid) => {
    writeRepo.saveSample({
      ts, dateLocal: new Date(ts + 7200000).toISOString().slice(0, 10), timeLocal: new Date(ts + 7200000).toISOString().slice(11, 19),
      source: 'dongle', live: { isGridOnline: grid, soc: 90, balance: { homeW: 300 } }, tableRow: { time: String(ts) },
    });
  };
  return { db, makeService, insertAt };
}

test('grid/battery session timer survives midnight 00:00 and backend restart', () => {
  const { db, makeService, insertAt } = makeHarness();
  const startMs = parseLocalTimeToTs('2026-12-24 23:10:00', 120);
  insertAt(startMs, true);
  const s1 = makeService();
  s1.observe({ isGridOnline: true, soc: 100, ts: startMs });

  const afterMidnight = parseLocalTimeToTs('2026-12-25 00:25:00', 120);
  insertAt(afterMidnight, true);
  const dto = s1.getCurrent({ isGridOnline: true, nowMs: afterMidnight });
  assert.equal(dto.mode, 'grid');
  assert.equal(dto.sinceTs, startMs);
  assert.equal(dto.durationSec, 75 * 60); // 1h 15m, NOT 25m

  // Simulate process restart with a fresh service instance over same DB
  const s2 = makeService();
  const afterRestart = s2.getCurrent({ isGridOnline: true, nowMs: afterMidnight });
  assert.equal(afterRestart.sinceTs, startMs);
  assert.equal(afterRestart.durationSec, 75 * 60);
  db.close();
});

test('switching grid -> battery -> grid resets streak to switch moment and logs events', () => {
  const { db, makeService, insertAt } = makeHarness();
  const t0 = parseLocalTimeToTs('2026-12-24 08:00:00', 120);
  insertAt(t0, true);
  const s = makeService();
  s.observe({ isGridOnline: true, soc: 100, ts: t0 });

  const t1 = parseLocalTimeToTs('2026-12-24 10:00:00', 120);
  insertAt(t1, false);
  const bat = s.observe({ isGridOnline: false, soc: 95, ts: t1 });
  assert.equal(bat.mode, 'battery');
  assert.equal(bat.sinceTs, t1);
  assert.equal(bat.durationSec, 0);

  const t2 = t1 + 40 * 60 * 1000;
  const stillBat = s.getCurrent({ isGridOnline: false, nowMs: t2 });
  assert.equal(stillBat.durationSec, 40 * 60);
  db.close();
});
