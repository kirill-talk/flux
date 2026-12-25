export const SLOT_STATUS = { ON: 'on', OFF: 'off', MAYBE: 'maybe' };

export function statusAt(slots, minuteOfDay) {
  if (!slots || slots.length === 0) return SLOT_STATUS.ON;
  const found = slots.find((s) => minuteOfDay >= s.startMin && minuteOfDay < s.endMin);
  return found ? found.status : SLOT_STATUS.ON;
}

export function merged(slots) {
  if (!slots || slots.length === 0) return [];
  const sorted = [...slots].sort((a, b) => a.startMin - b.startMin);
  const out = [{ ...sorted[0] }];
  for (const s of sorted.slice(1)) {
    const last = out[out.length - 1];
    if (s.status === last.status && s.startMin === last.endMin) last.endMin = s.endMin;
    else out.push({ ...s });
  }
  return out;
}

export function fillGaps(slots) {
  if (!slots || slots.length === 0) return [];
  const sorted = [...slots].sort((a, b) => a.startMin - b.startMin);
  const out = [];
  let cursor = 0;
  for (const raw of sorted) {
    if (raw.startMin > cursor) out.push({ startMin: cursor, endMin: Math.min(raw.startMin, 1440), status: SLOT_STATUS.ON });
    const startMin = Math.min(1440, Math.max(cursor, raw.startMin));
    const endMin = Math.min(1440, Math.max(startMin, raw.endMin));
    if (endMin > startMin) out.push({ startMin, endMin, status: raw.status });
    cursor = Math.max(cursor, endMin);
    if (cursor >= 1440) break;
  }
  if (cursor < 1440) out.push({ startMin: cursor, endMin: 1440, status: SLOT_STATUS.ON });
  return out;
}

export function nextSlotStart(schedule, minuteOfDay, status) {
  if (!schedule || schedule.emergency?.active) return null;
  const todayHit = (schedule.today || [])
    .filter((s) => s.status === status && s.startMin > minuteOfDay)
    .sort((a, b) => a.startMin - b.startMin)[0];
  if (todayHit) return { dayOffset: 0, minuteOfDay: todayHit.startMin };

  const tomorrowHit = (schedule.tomorrow || [])
    .filter((s) => s.status === status)
    .sort((a, b) => a.startMin - b.startMin)[0];
  if (tomorrowHit) return { dayOffset: 1, minuteOfDay: tomorrowHit.startMin };
  return null;
}

export function nextOn(schedule, minuteOfDay) {
  return nextSlotStart(schedule, minuteOfDay, SLOT_STATUS.ON);
}

export function minutesUntil(fromMinute, target) {
  if (!target) return null;
  return target.dayOffset === 0
    ? target.minuteOfDay - fromMinute
    : (1440 - fromMinute) + target.minuteOfDay;
}

export function nextChange(schedule, minuteOfDay) {
  if (!schedule || schedule.emergency?.active) return null;
  const current = statusAt(schedule.today, minuteOfDay);
  const nextToday = (schedule.today || [])
    .filter((s) => s.startMin > minuteOfDay && s.status !== current)
    .sort((a, b) => a.startMin - b.startMin)[0];
  if (nextToday) return { minutesUntil: nextToday.startMin - minuteOfDay, statusAfter: nextToday.status };
  if (schedule.tomorrow?.length) {
    const first = [...schedule.tomorrow].sort((a, b) => a.startMin - b.startMin)[0];
    return { minutesUntil: (1440 - minuteOfDay) + first.startMin, statusAfter: first.status };
  }
  return null;
}

export function formatMinute(minuteOfDay) {
  if (minuteOfDay >= 1440) return '24:00';
  const h = Math.floor(Math.max(0, minuteOfDay) / 60);
  const m = Math.max(0, minuteOfDay) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatWrappedClock(relativeMin, isEnd = false) {
  const r = Math.round(relativeMin);
  if (isEnd && (r === 1440 || r === 0)) return r === 1440 ? '24:00' : '00:00';
  const wrapped = ((r % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`;
}

/**
 * Continuous period of the current status (`off` by default) on a 3-day timeline:
 * yesterday (-1440..0), today (0..1440) and tomorrow (1440..2880), so periods crossing
 * midnight from yesterday or into tomorrow are stitched into a single start–end range.
 */
export function currentOutagePeriod(todaySlots, yesterdaySlots, tomorrowSlots, minuteOfDay, status = 'off') {
  if (!Array.isArray(todaySlots) || !todaySlots.length) return null;
  const shift = (list, offset) => (Array.isArray(list) ? list : []).map((s) => ({
    startMin: Number(s.startMin) + offset,
    endMin: Number(s.endMin) + offset,
    status: s.status,
  }));
  const timeline = merged([
    ...shift(yesterdaySlots, -1440),
    ...shift(todaySlots, 0),
    ...shift(tomorrowSlots, 1440),
  ]);
  const now = Number(minuteOfDay);
  const cur = timeline.find((s) => s.status === status && now >= s.startMin && now < s.endMin);
  if (!cur) return null;
  const startTime = formatWrappedClock(cur.startMin, false);
  const endTime = formatWrappedClock(cur.endMin, true);
  return {
    startMin: cur.startMin,
    endMin: cur.endMin,
    startTime,
    endTime,
    crossesPrevDay: cur.startMin < 0,
    crossesNextDay: cur.endMin > 1440,
    label: `${startTime}–${endTime}`,
  };
}
