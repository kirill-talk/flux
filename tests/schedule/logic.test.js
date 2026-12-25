import test from 'node:test';
import assert from 'node:assert/strict';
import { statusAt, nextOn, nextChange, fillGaps, currentOutagePeriod, SLOT_STATUS } from '../../shared/schedule/logic.js';
import { parseYasnoBlackout, parseMirror, normalizeCachedSnapshot } from '../../shared/schedule/parsers.js';
import { buildScheduleView } from '../../shared/schedule/view.js';
import { withYesterdaySlots } from '../../server/services/scheduleService.js';
import { parseLocalTimeToTs } from '../../shared/timeInfo.js';

test('YASNO parser maps Definite/Possible and fills gaps; emergency status detected', () => {
  const root = {
    '5.1': { today: { status: 'ScheduleApplies', slots: [{ start: 0, end: 300, type: 'NotPlanned' }, { start: 360, end: 600, type: 'Definite' }] }, tomorrow: { slots: [{ start: 600, end: 660, type: 'Possible' }] } },
  };
  const snap = parseYasnoBlackout(root, '5.1', 1000);
  assert.equal(snap.group, '5.1');
  assert.equal(snap.emergency.active, false);
  const explicitOff = snap.today.find((s) => s.status === SLOT_STATUS.OFF);
  assert.equal(snap.today[0].status, SLOT_STATUS.ON);
  assert.equal(explicitOff.startMin, 360);
  assert.ok(snap.tomorrow.some((s) => s.status === SLOT_STATUS.MAYBE));
});

test('mirror codes first/second/maybe and attention emergency work; schedule math crosses midnight', () => {
  const mirror = {
    fact: { today: 123, update: '24.12.2026 08:00', data: { '123': { GPV5: { 1: 'no', 2: 'first', 3: 'second', 4: 'maybe', 5: 'mfirst', 6: 'msecond', 7: 'yes' } } } },
    preset: { sch_names: { GPV5: 'Q5' }, data: { GPV5: { 2: { 23: 'no' }, 3: { 1: 'no' } } } },
    attention: { text: '' },
  };
  const snap = parseMirror(mirror, '5', 5000, 2);
  assert.ok(snap.today.some((s) => s.status === 'off' && s.startMin === 0 && s.endMin === 90)); // merged contiguous off slots
  assert.ok(snap.today.some((s) => s.status === 'maybe' && s.startMin <= 180 && s.endMin >= 240));

  const sched = {
    today: fillGaps([{ startMin: 1380, endMin: 1440, status: 'off' }]), // 23:00 off
    tomorrow: fillGaps([{ startMin: 0, endMin: 90, status: 'off' }]), // until 01:30
    emergency: { active: false },
  };
  assert.equal(statusAt(sched.today, 23 * 60 + 30), 'off');
  const nOn = nextOn(sched, 23 * 60 + 30);
  assert.deepEqual(nOn, { dayOffset: 1, minuteOfDay: 90 });
  const nc = nextChange(sched, 23 * 60 + 30);
  assert.equal(nc.minutesUntil, 30); // next day boundary at 00:00, matching Kotlin nextChange behavior
});

test('buildScheduleView formats countdown and off-until strings', () => {
  const snap = {
    group: '5.1', groups: ['5.1'], source: 'yasno', updatedAtEpochMs: 1, fetchedAtEpochMs: 1,
    today: fillGaps([{ startMin: 1080, endMin: 1290, status: 'off' }]), // 18:00-21:30
    tomorrow: null, emergency: { active: false },
  };
  const nowMs = parseLocalTimeToTs('2026-12-24 12:22:00', 120); // Kyiv 12:22 (UTC+2)
  // kyivMinuteOfDay uses Intl Europe/Kyiv (UTC+2 in Dec) -> 12:22
  const view = buildScheduleView(snap, nowMs);
  assert.match(view.headline, /Next in 5h 38m · 18:00–21:30/);
  assert.ok(Math.abs(view.nowPct - 51.5) < 1);
});

test('buildScheduleView rolls tomorrow into today after midnight by todayDate', () => {
  const snap = {
    group: '13.1', groups: ['13.1'], source: 'yasno', updatedAtEpochMs: 1, fetchedAtEpochMs: 1, todayDate: '2026-12-24',
    today: fillGaps([{ startMin: 990, endMin: 1230, status: 'off' }]),
    tomorrow: fillGaps([{ startMin: 0, endMin: 180, status: 'off' }, { startMin: 180, endMin: 360, status: 'on' }, { startMin: 360, endMin: 810, status: 'off' }]),
    emergency: { active: false },
  };
  const nowMs = parseLocalTimeToTs('2026-12-25 00:30:00', 120);
  const view = buildScheduleView(snap, nowMs);
  assert.equal(view.nowStatus, 'off');
  assert.equal(view.nextOn.time, '03:00');
  assert.deepEqual(view.slots[0], { startMin: 0, endMin: 180, status: 'off' });
  assert.equal(view.stale, true);
});

test('currentOutagePeriod merges current outage across previous and next midnight boundaries', () => {
  // Same day 09:00–13:30
  const sameDay = currentOutagePeriod(
    fillGaps([{ startMin: 540, endMin: 810, status: 'off' }]),
    null,
    null,
    600,
    'off',
  );
  assert.equal(sameDay.label, '09:00–13:30');
  assert.equal(sameDay.crossesPrevDay, false);
  assert.equal(sameDay.crossesNextDay, false);

  // Yesterday 22:30–24:00 + today 00:00–03:00, now 00:45
  const fromYesterday = currentOutagePeriod(
    fillGaps([{ startMin: 0, endMin: 180, status: 'off' }]),
    fillGaps([{ startMin: 1350, endMin: 1440, status: 'off' }]),
    null,
    45,
    'off',
  );
  assert.equal(fromYesterday.label, '22:30–03:00');
  assert.equal(fromYesterday.crossesPrevDay, true);

  // Today 23:00–24:00 + tomorrow 00:00–02:30, now 23:15
  const intoTomorrow = currentOutagePeriod(
    fillGaps([{ startMin: 1380, endMin: 1440, status: 'off' }]),
    null,
    fillGaps([{ startMin: 0, endMin: 150, status: 'off' }]),
    1395,
    'off',
  );
  assert.equal(intoTomorrow.label, '23:00–02:30');
  assert.equal(intoTomorrow.crossesNextDay, true);

  // Must NOT merge across an ON slot on either side
  const bounded = currentOutagePeriod(
    fillGaps([{ startMin: 60, endMin: 180, status: 'off' }]),
    fillGaps([{ startMin: 1380, endMin: 1440, status: 'off' }]), // yesterday off ends 24:00, but today starts ON until 01:00
    null,
    100,
    'off',
  );
  assert.equal(bounded.label, '01:00–03:00');

  // Crosses both midnight boundaries
  const both = currentOutagePeriod(
    fillGaps([{ startMin: 0, endMin: 1440, status: 'off' }]),
    fillGaps([{ startMin: 1320, endMin: 1440, status: 'off' }]),
    fillGaps([{ startMin: 0, endMin: 90, status: 'off' }]),
    720,
    'off',
  );
  assert.equal(both.label, '22:00–01:30');
});

test('buildScheduleView exposes currentOutage and yesterday (including dayDiff=1 rollover)', () => {
  const snap = {
    group: '13.1', groups: ['13.1'], source: 'yasno', updatedAtEpochMs: 1, fetchedAtEpochMs: 1, todayDate: '2026-12-24',
    today: fillGaps([{ startMin: 1350, endMin: 1440, status: 'off' }]), // 22:30–24:00
    tomorrow: fillGaps([{ startMin: 0, endMin: 180, status: 'off' }, { startMin: 180, endMin: 1440, status: 'on' }]),
    emergency: { active: false },
  };
  const nowMs = parseLocalTimeToTs('2026-12-25 00:30:00', 120);
  const view = buildScheduleView(snap, nowMs);
  assert.equal(view.nowStatus, 'off');
  assert.ok(Array.isArray(view.yesterday) && view.yesterday.length > 0);
  assert.equal(view.currentOutage.label, '22:30–03:00');

  // Same-day snapshot carrying yesterday slots saved by scheduleService
  const sameDaySnap = {
    ...snap,
    todayDate: '2026-12-25',
    yesterday: snap.today,
    today: snap.tomorrow,
    tomorrow: null,
  };
  const view2 = buildScheduleView(sameDaySnap, nowMs);
  assert.equal(view2.currentOutage.label, '22:30–03:00');
  assert.equal(view2.currentOutage.endTime, '03:00');
});

test('withYesterdaySlots carries cached.today on rollover and preserves same-day yesterday across refetches', () => {
  const yesterday = fillGaps([{ startMin: 1320, endMin: 1440, status: 'off' }]);
  const cached = { group: '13.1', todayDate: '2026-12-24', today: yesterday, fetchedAtEpochMs: 1 };
  const nextDay = { group: '13.1', todayDate: '2026-12-25', fetchedAtEpochMs: 2, today: fillGaps([{ startMin: 0, endMin: 60, status: 'off' }]) };
  const rolled = withYesterdaySlots(nextDay, cached);
  assert.deepEqual(rolled.yesterday, yesterday);

  // Later same-day refetch has cached.todayDate === snap.todayDate -> must reuse cached.yesterday, not overwrite with new today
  const refetch = { ...nextDay, fetchedAtEpochMs: 3 };
  const refetched = withYesterdaySlots(refetch, rolled);
  assert.deepEqual(refetched.yesterday, yesterday);
  assert.deepEqual(normalizeCachedSnapshot(rolled).yesterday, yesterday);

  // Different group must not borrow another group's yesterday
  const otherGroup = withYesterdaySlots({ ...nextDay, group: '14.1' }, cached);
  assert.equal(otherGroup.yesterday, null);
});

test('parseMirror extracts yesterday schedule from previous fact.data entry', () => {
  const yesterdayHours = Object.fromEntries(Array.from({ length: 24 }, (_, i) => [String(i + 1), i === 23 ? 'no' : 'yes']));
  yesterdayHours['23'] = 'no'; // hour 23 -> 22:00–23:00
  yesterdayHours['24'] = 'no'; // hour 24 -> 23:00–24:00
  const mirror = {
    fact: {
      today: 200,
      update: '25.12.2026 01:00',
      data: {
        '100': { 'GPV13.1': yesterdayHours },
        '200': { 'GPV13.1': { 1: 'no' } },
      },
    },
    preset: { sch_names: { 'GPV13.1': 'Q13.1' }, data: { 'GPV13.1': {} } },
    attention: { text: '' },
  };
  const snap = parseMirror(mirror, '13.1', 5000, 5);
  assert.ok(Array.isArray(snap.yesterday));
  assert.equal(currentOutagePeriod(snap.today, snap.yesterday, snap.tomorrow, 30, 'off')?.label, '22:00–01:00');
});
