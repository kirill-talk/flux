import { parseLocalTimeToTs } from '../../shared/timeInfo.js';
import { localSampleToPoint, fetchCloudDayRows } from './cloudAdapters.js';

/** Merges cloud rows with local SQLite samples: local wins within the same minute, dedupe by time for Logs. */
export function mergePoints(localPoints, cloudPoints) {
  const byMinute = new Map();
  for (const p of cloudPoints) if (Number.isFinite(p.ts)) byMinute.set(Math.floor(p.ts / 60000), p);
  for (const p of localPoints) if (Number.isFinite(p.ts)) byMinute.set(Math.floor(p.ts / 60000), p);
  return [...byMinute.values()].sort((a, b) => a.ts - b.ts);
}

export function mergeLogRows(localRows, cloudRows) {
  const byTime = new Map();
  for (const r of cloudRows) if (r?.time) byTime.set(r.time, r);
  for (const r of localRows) if (r?.time) byTime.set(r.time, r);
  return [...byTime.values()].sort((a, b) => {
    const ta = parseLocalTimeToTs(a.time, 0);
    const tb = parseLocalTimeToTs(b.time, 0);
    return (Number.isFinite(ta) && Number.isFinite(tb) ? tb - ta : 0);
  });
}

export function createHistoryService({ cloudClient, samplesReadRepo, kvRepo, permissions, tzOffsetMinutes = 120 }) {
  async function getDayBundle(dateStr, { session = null, forceRefresh = false } = {}) {
    const localSamples = samplesReadRepo.forDate(dateStr, { withParams: true });
    const localPoints = localSamples.map(localSampleToPoint);
    const localLogRows = localSamples.map((s) => s.params).filter(Boolean).filter((r) => r.time);

    const target = permissions.cloudTarget(session);
    if (!target?.serial) return { points: localPoints, logRows: mergeLogRows(localLogRows, []) };

    let cloudPoints = [];
    let cloudLogRows = [];
    try {
      const isToday = dateStr === localTodayStr();
      const res = await fetchCloudDayRows({
        cloudClient, kvRepo, dateStr, serial: target.serial, customCookie: target.customCookie, isToday, tzOffsetMinutes, forceRefresh,
      });
      cloudPoints = res.points;
      cloudLogRows = res.rawRows || [];
    } catch (err) {
      if (!localPoints.length) throw err;
    }

    const points = mergePoints(localPoints, cloudPoints);
    const logRows = mergeLogRows(localLogRows, cloudLogRows);
    return { points, logRows };
  }

  function localTodayStr() {
    return getTimeInfoSafe().dateStr;
  }

  function getTimeInfoSafe() {
    const d = new Date(Date.now() + tzOffsetMinutes * 60000);
    const p = (n) => String(n).padStart(2, '0');
    return { dateStr: `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}` };
  }

  return {
    getDayBundle,
    todayStr: localTodayStr,
    async getRangePoints(fromDate, toDate, { session = null, maxDays = 62 } = {}) {
      const dates = enumerateDates(fromDate, toDate, maxDays);
      const bundles = [];
      // Bounded concurrency (3) so 30D loads fast without hammering Luxpower cloud
      let idx = 0;
      async function worker() {
        while (idx < dates.length) {
          const d = dates[idx++];
          const b = await getDayBundle(d, { session }).catch(() => ({ points: [] }));
          bundles.push(b.points);
        }
      }
      await Promise.all([worker(), worker(), worker()]);
      return bundles.flat().sort((a, b) => a.ts - b.ts);
    },
  };
}

export function enumerateDates(fromDate, toDate, maxDays = 62) {
  const out = [];
  const start = new Date(`${fromDate}T00:00:00Z`);
  const end = new Date(`${toDate}T00:00:00Z`);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end < start) return [fromDate].filter(Boolean);
  let count = 0;
  for (let t = start.getTime(); t <= end.getTime() && count < maxDays; t += 86400000, count++) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out.length ? out : [fromDate];
}
