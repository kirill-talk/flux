export function createSourceStateRepo(db) {
  return {
    get(inverterSn) {
      return db.prepare('SELECT * FROM power_source_state WHERE inverter_sn = ?').get(inverterSn || 'default') || null;
    },
    upsert(inverterSn, { mode, sinceTs, startSoc, updatedTs }) {
      db.prepare(`
        INSERT OR REPLACE INTO power_source_state (inverter_sn, mode, since_ts, start_soc, updated_ts)
        VALUES (?, ?, ?, ?, ?)
      `).run(inverterSn || 'default', mode, sinceTs, startSoc ?? null, updatedTs);
    },
    insertEvent({ ts, fromMode = null, toMode, soc = null, source = 'live' }) {
      db.prepare('INSERT INTO power_events (ts, from_mode, to_mode, soc, source) VALUES (?, ?, ?, ?, ?)').run(ts, fromMode, toMode, soc, source);
    },
    eventsInRange(fromTs, toTs) {
      return db.prepare('SELECT * FROM power_events WHERE ts >= ? AND ts <= ? ORDER BY ts ASC').all(fromTs, toTs);
    },
  };
}
