/**
 * Tracks continuous time on Grid vs Battery since the last physical switch.
 * Persisted in SQLite so midnight rollover AND container restarts never reset the timer.
 */
export function createSourceStateService({ stateRepo, samplesReadRepo, inverterSn = 'default' }) {
  function toDto(row, nowMs = Date.now()) {
    if (!row) return null;
    return {
      mode: row.mode,
      sinceTs: row.since_ts,
      durationSec: Math.max(0, Math.floor((nowMs - row.since_ts) / 1000)),
      startSoc: row.start_soc ?? null,
    };
  }

  function reconstructInitial(nowMs, isGridOnline, soc) {
    const sinceTs = samplesReadRepo.sinceTsOfContiguousMode(nowMs, Boolean(isGridOnline));
    const safeSince = Number.isFinite(sinceTs) && sinceTs <= nowMs ? sinceTs : nowMs;
    return { mode: isGridOnline ? 'grid' : 'battery', sinceTs: safeSince, startSoc: soc ?? null, updatedTs: nowMs };
  }

  return {
    /** Called after each persisted sample with its epoch ts. */
    observe({ isGridOnline, soc = null, ts = Date.now() }) {
      const mode = isGridOnline ? 'grid' : 'battery';
      const current = stateRepo.get(inverterSn);
      if (!current) {
        const init = reconstructInitial(ts, isGridOnline, soc);
        stateRepo.upsert(inverterSn, init);
        stateRepo.insertEvent({ ts: init.sinceTs, fromMode: null, toMode: mode, soc, source: 'init' });
      } else if (current.mode !== mode) {
        stateRepo.upsert(inverterSn, { mode, sinceTs: ts, startSoc: soc, updatedTs: ts });
        stateRepo.insertEvent({ ts, fromMode: current.mode, toMode: mode, soc, source: 'live' });
      }
      return toDto(stateRepo.get(inverterSn), ts);
    },

    getCurrent({ isGridOnline = true, soc = null, nowMs = Date.now() } = {}) {
      const existing = stateRepo.get(inverterSn);
      if (existing) return toDto(existing, nowMs);
      // Non-destructive fallback before first sample arrives
      const mode = isGridOnline ? 'grid' : 'battery';
      const sinceTs = samplesReadRepo.sinceTsOfContiguousMode(nowMs, Boolean(isGridOnline));
      return {
        mode,
        sinceTs: Math.min(nowMs, Number.isFinite(sinceTs) ? sinceTs : nowMs),
        durationSec: Math.max(0, Math.floor((nowMs - Math.min(nowMs, sinceTs || nowMs)) / 1000)),
        startSoc: soc,
      };
    },
  };
}
