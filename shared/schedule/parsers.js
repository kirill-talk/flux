import { SLOT_STATUS, fillGaps, merged } from './logic.js';

const NUM = Number.isFinite;

export function sortedGroups(groups) {
  return [...groups].sort((a, b) => {
    const pa = String(a).split('.').map((n) => parseInt(n, 10));
    const pb = String(b).split('.').map((n) => parseInt(n, 10));
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const va = NUM(pa[i]) ? pa[i] : Number.MAX_SAFE_INTEGER;
      const vb = NUM(pb[i]) ? pb[i] : Number.MAX_SAFE_INTEGER;
      if (va !== vb) return va - vb;
    }
    return String(a).localeCompare(String(b));
  });
}

function yasnoSlots(dayObj) {
  const arr = Array.isArray(dayObj?.slots) ? dayObj.slots : [];
  const out = [];
  for (const item of arr) {
    const start = Number(item?.start ?? -1);
    const end = Number(item?.end ?? -1);
    if (!NUM(start) || !NUM(end) || end <= start) continue;
    const type = String(item?.type || '');
    let status = SLOT_STATUS.ON;
    if (/definite/i.test(type)) status = SLOT_STATUS.OFF;
    else if (/possible|probable/i.test(type)) status = SLOT_STATUS.MAYBE;
    out.push({
      startMin: Math.max(0, Math.min(1440, start)),
      endMin: Math.max(0, Math.min(1440, end)),
      status,
    });
  }
  return out;
}

export function parseYasnoBlackout(root, group, fetchedAtEpochMs) {
  const groups = sortedGroups(Object.keys(root || {}));
  const selected = group && Object.hasOwn(root, group) ? group : (groups[0] || '');
  const entry = root?.[selected] || {};
  const todayObj = entry.today || null;
  const tomorrowObj = entry.tomorrow || null;
  const status = String(todayObj?.status || '');
  const slotsToday = fillGaps(yasnoSlots(todayObj));
  const emergencyActive = /mergency/i.test(status)
    || (status !== '' && status.toLowerCase() !== 'scheduleapplies' && slotsToday.length === 0);

  const tSlots = tomorrowObj ? yasnoSlots(tomorrowObj) : [];
  return {
    group: selected,
    groups,
    updatedAtEpochMs: fetchedAtEpochMs,
    fetchedAtEpochMs,
    todayDate: String(todayObj?.date || '').slice(0, 10) || null,
    today: slotsToday,
    tomorrow: tSlots.length ? fillGaps(tSlots) : null,
    emergency: emergencyActive
      ? { active: true, message: status || null, sinceEpochMs: fetchedAtEpochMs }
      : { active: false, message: null, sinceEpochMs: null },
    source: 'yasno',
  };
}

function hourMapToSlots(hours) {
  if (!hours || typeof hours !== 'object') return null;
  const out = [];
  for (let hour = 1; hour <= 24; hour++) {
    const code = String(hours[String(hour)] ?? 'yes').trim().toLowerCase();
    const start = (hour - 1) * 60;
    const mid = start + 30;
    const end = start + 60;
    if (code === 'no') out.push({ startMin: start, endMin: end, status: SLOT_STATUS.OFF });
    else if (code === 'first') {
      out.push({ startMin: start, endMin: mid, status: SLOT_STATUS.OFF }, { startMin: mid, endMin: end, status: SLOT_STATUS.ON });
    } else if (code === 'second') {
      out.push({ startMin: start, endMin: mid, status: SLOT_STATUS.ON }, { startMin: mid, endMin: end, status: SLOT_STATUS.OFF });
    } else if (code === 'maybe') out.push({ startMin: start, endMin: end, status: SLOT_STATUS.MAYBE });
    else if (code === 'mfirst') {
      out.push({ startMin: start, endMin: mid, status: SLOT_STATUS.MAYBE }, { startMin: mid, endMin: end, status: SLOT_STATUS.ON });
    } else if (code === 'msecond') {
      out.push({ startMin: start, endMin: mid, status: SLOT_STATUS.ON }, { startMin: mid, endMin: end, status: SLOT_STATUS.MAYBE });
    } else out.push({ startMin: start, endMin: end, status: SLOT_STATUS.ON });
  }
  return out;
}

function kyivTzOffsetMs(utcMs) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(new Date(utcMs)).reduce((acc, p) => ({ ...acc, [p.type]: Number(p.value) }), {});
  const hour = parts.hour === 24 ? 0 : parts.hour;
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, hour, parts.minute, parts.second);
  return asUtc - utcMs;
}

function parseMirrorUpdate(raw) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2})/.exec(String(raw || '').trim());
  if (!m) return null;
  const [, dd, mm, yyyy, hh, mi] = m;
  const guess = Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd), Number(hh), Number(mi), 0);
  return guess - kyivTzOffsetMs(guess);
}

export function toGpvKey(groupShort) {
  const g = String(groupShort || '').trim();
  return g.startsWith('GPV') ? g : `GPV${g}`;
}

function mirrorYesterdaySlots(factData, todayKey, groupShort) {
  const numToday = Number(todayKey);
  let yKey = null;
  for (const k of Object.keys(factData || {})) {
    if (k === todayKey) continue;
    if (Number.isFinite(numToday)) {
      const nk = Number(k);
      if (Number.isFinite(nk) && nk < numToday && (yKey === null || nk > Number(yKey))) yKey = k;
    } else if (k < todayKey && (yKey === null || k > yKey)) {
      yKey = k;
    }
  }
  const hours = yKey !== null ? factData[yKey]?.[toGpvKey(groupShort)] : null;
  return hours ? hourMapToSlots(hours) : null;
}

export function parseMirror(root, groupShort, fetchedAtEpochMs, todayWeekday = 1) {
  const schNames = root?.preset?.sch_names || {};
  let groups = Object.keys(schNames).map((k) => k.replace(/^GPV/, ''));
  const fact = root?.fact || {};
  const factData = fact.data || {};
  const todayKey = fact.today !== undefined && fact.today !== null ? String(fact.today) : Object.keys(factData)[0];
  const todayHours = (factData[todayKey] || factData[Object.keys(factData)[0]] || {})?.[toGpvKey(groupShort)];

  if (groups.length === 0) {
    groups = Object.keys(factData[todayKey] || {}).map((k) => k.replace(/^GPV/, ''));
  }
  const trimmed = String(groupShort || '').trim();
  const shortClean = trimmed.replace(/^GPV/, '');
  let selectedShort = sortedGroups(groups)[0] || '';
  if (trimmed && groups.includes(trimmed)) selectedShort = trimmed;
  else if (shortClean && groups.includes(shortClean)) selectedShort = shortClean;

  const preset = root?.preset?.data?.[toGpvKey(selectedShort)] || {};
  const tomorrowWeekday = (todayWeekday % 7) + 1;
  const todaySlots = hourMapToSlots((factData[todayKey] || {})[toGpvKey(selectedShort)] ?? todayHours)?.filter(Boolean)
    || hourMapToSlots(preset[String(todayWeekday)])
    || [];
  const tomorrowRaw = hourMapToSlots(preset[String(tomorrowWeekday)]);
  const yesterdayRaw = mirrorYesterdaySlots(factData, todayKey, selectedShort);
  const attentionText = String(root?.attention?.text || '').trim();

  return {
    group: selectedShort,
    groups: sortedGroups(groups),
    updatedAtEpochMs: parseMirrorUpdate(fact.update) || fetchedAtEpochMs,
    fetchedAtEpochMs,
    todayDate: new Date(fetchedAtEpochMs + 180 * 60000).toISOString().slice(0, 10),
    today: merged(todaySlots),
    tomorrow: tomorrowRaw ? merged(tomorrowRaw) : null,
    yesterday: yesterdayRaw ? merged(yesterdayRaw) : null,
    emergency: attentionText
      ? { active: true, message: attentionText, sinceEpochMs: fetchedAtEpochMs }
      : { active: false, message: null, sinceEpochMs: null },
    source: 'mirror',
  };
}

export function normalizeCachedSnapshot(parsed) {
  if (!parsed || !Array.isArray(parsed.today) || !parsed.fetchedAtEpochMs) return null;
  return {
    group: parsed.group || '',
    groups: Array.isArray(parsed.groups) ? parsed.groups : [],
    updatedAtEpochMs: parsed.updatedAtEpochMs ?? null,
    fetchedAtEpochMs: parsed.fetchedAtEpochMs,
    todayDate: parsed.todayDate || null,
    today: parsed.today,
    tomorrow: Array.isArray(parsed.tomorrow) ? parsed.tomorrow : null,
    yesterday: Array.isArray(parsed.yesterday) ? parsed.yesterday : null,
    emergency: parsed.emergency || { active: false, message: null, sinceEpochMs: null },
    source: parsed.source || 'cache',
  };
}
