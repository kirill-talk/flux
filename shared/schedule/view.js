import { statusAt, nextSlotStart, minutesUntil, formatMinute, merged } from './logic.js';

export function kyivMinuteOfDay(nowMs = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(nowMs)).reduce((acc, p) => ({ ...acc, [p.type]: Number(p.value) }), {});
  return ((parts.hour === 24 ? 0 : parts.hour) % 24) * 60 + parts.minute;
}

export function kyivWeekday(nowMs = Date.now()) {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Kyiv', weekday: 'short' }).format(new Date(nowMs));
  return { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[wd] || 1;
}

function findSlotByStart(slots, startMin, status) {
  return (slots || []).find((s) => s.status === status && s.startMin === startMin) || null;
}

export function buildScheduleView(snapshot, nowMs = Date.now(), { stale = false } = {}) {
  if (!snapshot) return null;
  const minuteOfDay = kyivMinuteOfDay(nowMs);
  const slots = merged(snapshot.today || []);
  const nowStatus = snapshot.emergency?.active ? 'emergency' : statusAt(slots, minuteOfDay);

  const nextOffRaw = nextSlotStart(snapshot, minuteOfDay, 'off');
  const nextOnRaw = nextSlotStart(snapshot, minuteOfDay, 'on');
  const toPoint = (raw) => (raw ? {
    dayOffset: raw.dayOffset,
    time: formatMinute(raw.minuteOfDay),
    minutesUntil: minutesUntil(minuteOfDay, raw),
  } : null);
  const nextOff = toPoint(nextOffRaw);
  const nextOn = toPoint(nextOnRaw);

  const stripSlots = slots.map((s) => ({
    startPct: Number(((s.startMin / 1440) * 100).toFixed(3)),
    widthPct: Number(((Math.max(0, s.endMin - s.startMin) / 1440) * 100).toFixed(3)),
    status: s.status,
  }));

  let headline = 'Schedule unavailable';
  if (snapshot.emergency?.active) {
    headline = 'Emergency schedule · no fixed times';
  } else if (nowStatus === 'off') {
    const curOff = slots.find((s) => s.status === 'off' && minuteOfDay >= s.startMin && minuteOfDay < s.endMin);
    const untilText = curOff ? formatMinute(curOff.endMin) : (nextOn?.label || '—');
    headline = `Off now · until ${untilText}`;
  } else if (nextOff) {
    const targetSlots = nextOff.dayOffset === 0 ? slots : merged(snapshot.tomorrow || []);
    const offSlot = findSlotByStart(targetSlots, nextOff.minutesUntil + (nextOff.dayOffset === 0 ? minuteOfDay : (1440 - minuteOfDay)), 'off')
      || targetSlots.find((s) => s.status === 'off');
    const endText = offSlot ? formatMinute(offSlot.endMin) : '';
    headline = `Next in ${formatDurationShort(nextOff.minutesUntil)} · ${nextOff.time}${endText ? `–${endText}` : ''}`;
  } else {
    headline = 'No more outages today';
  }

  return {
    group: snapshot.group,
    groups: snapshot.groups || [],
    source: snapshot.source,
    stale: Boolean(stale),
    updatedAt: snapshot.updatedAtEpochMs,
    fetchedAt: snapshot.fetchedAtEpochMs,
    minuteOfDay,
    nowPct: Number(((minuteOfDay / 1440) * 100).toFixed(3)),
    nowStatus,
    nextOff,
    nextOn,
    emergency: snapshot.emergency || { active: false },
    segments: stripSlots,
    slots,
    tomorrow: snapshot.tomorrow || null,
    headline,
  };
}

function formatDurationShort(minutesTotal) {
  const mSafe = Math.max(1, Math.round(minutesTotal));
  const h = Math.floor(mSafe / 60);
  const m = mSafe % 60;
  if (h <= 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}
