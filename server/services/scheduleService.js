import { parseYasnoBlackout, parseMirror, normalizeCachedSnapshot } from '../../shared/schedule/parsers.js';
import { buildScheduleView, kyivWeekday } from '../../shared/schedule/view.js';

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const DEFAULT_TTL_MS = 30 * 60 * 1000;

function kyivDayOf(ms) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}

function dayDiff(aStr, bStr) {
  return Math.round((Date.parse(`${bStr}T00:00:00Z`) - Date.parse(`${aStr}T00:00:00Z`)) / 86400000);
}

/** Carry previous day's `today` (or existing same-day `yesterday`) into a fresh snapshot. */
export function withYesterdaySlots(snap, cached) {
  if (!snap) return snap;
  if (Array.isArray(snap.yesterday) && snap.yesterday.length) return snap;
  if (!cached || !Array.isArray(cached.today)) return { ...snap, yesterday: snap.yesterday || null };
  if (snap.group && cached.group && snap.group !== cached.group) return { ...snap, yesterday: snap.yesterday || null };

  const snapDate = snap.todayDate || kyivDayOf(snap.fetchedAtEpochMs || Date.now());
  const cachedDate = cached.todayDate || kyivDayOf(cached.fetchedAtEpochMs || Date.now());
  let yesterday = snap.yesterday || null;
  if (dayDiff(cachedDate, snapDate) === 1) {
    yesterday = cached.today;
  } else if (cachedDate === snapDate && Array.isArray(cached.yesterday)) {
    yesterday = cached.yesterday;
  }
  return { ...snap, yesterday };
}

export function createScheduleService({ kvRepo, fetchImpl = fetch }) {
  let inFlight = null;

  const mode = () => process.env.OUTAGE_SOURCE_MODE || 'auto';
  const defaultGroup = () => process.env.OUTAGE_GROUP || '';
  const customUrl = () => (process.env.OUTAGE_SCHEDULE_CUSTOM_URL || '').trim();
  const yasnoUrl = () => (process.env.OUTAGE_YASNO_URL || '').trim();
  const mirrorUrl = () => (process.env.OUTAGE_MIRROR_URL || '').trim();

  async function fetchText(url) {
    const cached = kvRepo.get('schedule:http:' + url);
    const headers = { 'User-Agent': USER_AGENT, Accept: 'application/json' };
    if (cached?.etag) headers['If-None-Match'] = cached.etag;
    const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(10000) });
    if (res.status === 304 && cached?.body) return { body: cached.body, etag: cached.etag };
    if (!res.ok) throw new Error(`Schedule HTTP ${res.status}`);
    const body = await res.text();
    if (!body.trim()) throw new Error('Empty schedule body');
    const etag = res.headers.get('etag');
    kvRepo.set('schedule:http:' + url, { body, etag });
    return { body, etag };
  }

  function parseFromBody(kind, body, group) {
    const root = JSON.parse(body);
    const now = Date.now();
    if (kind === 'yasno') return parseYasnoBlackout(root, group, now);
    const snap = parseMirror(root, group, now, kyivWeekday(now));
    return { ...snap, source: kind === 'custom' ? 'custom' : 'mirror' };
  }

  async function fetchFresh(group) {
    const m = mode();
    const attempts = [];
    const addYasno = () => yasnoUrl() && attempts.push(() => fetchText(yasnoUrl()).then(({ body }) => parseFromBody('yasno', body, group)));
    const addMirror = () => mirrorUrl() && attempts.push(() => fetchText(mirrorUrl()).then(({ body }) => parseFromBody('mirror', body, group)));
    if (m === 'mirror_only') addMirror();
    else if (m === 'custom' && customUrl()) attempts.push(() => fetchText(customUrl()).then(({ body }) => parseFromBody('custom', body, group)));
    else { addYasno(); addMirror(); }
    if (!attempts.length) throw new Error('No schedule source configured (set OUTAGE_YASNO_URL, OUTAGE_MIRROR_URL or OUTAGE_SCHEDULE_CUSTOM_URL)');
    let lastErr = null;
    for (const attempt of attempts) {
      try {
        const snap = withYesterdaySlots(await attempt(), kvRepo.get('schedule:last'));
        kvRepo.set('schedule:last', snap);
        return snap;
      } catch (err) { lastErr = err; }
    }
    throw lastErr || new Error('No schedule source available');
  }

  async function refresh({ group = defaultGroup(), force = false } = {}) {
    const cached = kvRepo.get('schedule:last');
    const freshEnough = cached && Date.now() - cached.fetchedAtEpochMs < DEFAULT_TTL_MS;
    if (!force && freshEnough) return cached;
    if (!force && inFlight) return inFlight;

    inFlight = (async () => {
      try { return await fetchFresh(group); } catch (err) { return cached || null; } finally { inFlight = null; }
    })();
    return inFlight;
  }

  function getCachedSnapshot(group = defaultGroup()) {
    const snap = normalizeCachedSnapshot(kvRepo.get('schedule:last'));
    if (!snap) return null;
    if (group && group !== snap.group) {
      const yasnoCached = yasnoUrl() ? kvRepo.get('schedule:http:' + yasnoUrl()) : null;
      const mirrorCached = mirrorUrl() ? kvRepo.get('schedule:http:' + mirrorUrl()) : null;
      const cachedHttp = yasnoCached || mirrorCached;
      if (cachedHttp?.body) {
        try {
          const kind = yasnoCached ? 'yasno' : 'mirror';
          const reparsed = withYesterdaySlots(parseFromBody(kind, cachedHttp.body, group), snap);
          if (reparsed.group === group) return reparsed;
        } catch { /* fall back to default cached group */ }
      }
    }
    return snap;
  }

  return {
    refresh,
    getSnapshot: getCachedSnapshot,
    async getView({ group, forceRefresh = false, nowMs = Date.now() } = {}) {
      const effectiveGroup = group || defaultGroup();
      let snap = getCachedSnapshot(effectiveGroup);
      const stale = !snap || Date.now() - snap.fetchedAtEpochMs >= DEFAULT_TTL_MS;
      const dayOf = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
      const snapDay = snap ? (snap.todayDate || dayOf(snap.fetchedAtEpochMs)) : null;
      const dayRolled = Boolean(snapDay && snapDay !== dayOf(nowMs));
      if (!snap || forceRefresh || dayRolled) {
        snap = (await refresh({ group: effectiveGroup, force: forceRefresh })) || snap;
      } else if (stale) {
        refresh({ group: effectiveGroup, force: true }).catch(() => {});
      }
      return snap ? buildScheduleView(snap, nowMs, { stale: !snap || Date.now() - snap.fetchedAtEpochMs >= DEFAULT_TTL_MS }) : null;
    },
  };
}
