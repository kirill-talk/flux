function mapRow(row, withParams = false) {
  if (!row) return null;
  const out = {
    ts: row.ts,
    date: row.date_local,
    time: `${row.date_local} ${row.time_local}`,
    timeOnly: row.time_local,
    isGridOnline: row.is_grid_on === 1,
    source: row.source,
    soc: row.soc,
    vBat: row.v_bat,
    iBat: row.i_bat,
    solarPv: row.p_pv,
    batteryCharge: row.p_charge,
    batteryDischarge: row.p_discharge,
    gridImport: row.p_grid_import,
    gridExport: row.p_grid_export,
    consumption: row.p_load,
    pinv: row.p_inv,
    gridVoltageV: row.v_grid,
    frequency: row.f_grid,
    tInner: row.t_inner,
    tBat: row.t_bat,
  };
  if (withParams) {
    try { out.params = JSON.parse(row.payload_json); } catch { out.params = {}; }
  }
  return out;
}

export function createSamplesReadRepo(db) {
  return {
    forDate(dateLocal, { withParams = true, newestFirst = false } = {}) {
      const dir = newestFirst ? 'DESC' : 'ASC';
      return db.prepare(`SELECT * FROM samples WHERE date_local = ? ORDER BY ts ${dir}`).all(dateLocal).map((r) => mapRow(r, withParams));
    },
    range(fromTs, toTs, { withParams = false, newestFirst = false, limit = 50000 } = {}) {
      const dir = newestFirst ? 'DESC' : 'ASC';
      return db.prepare(`SELECT * FROM samples WHERE ts >= ? AND ts <= ? ORDER BY ts ${dir} LIMIT ?`).all(fromTs, toTs, limit).map((r) => mapRow(r, withParams));
    },
    latest(limit = 100, { withParams = true } = {}) {
      return db.prepare('SELECT * FROM samples ORDER BY ts DESC LIMIT ?').all(limit).map((r) => mapRow(r, withParams));
    },
    rawRowsSince(sinceTs, limit = 1000) {
      return db.prepare('SELECT * FROM samples WHERE ts > ? ORDER BY ts ASC LIMIT ?').all(sinceTs, limit);
    },
    countForDate(dateLocal) {
      return db.prepare('SELECT COUNT(*) AS c FROM samples WHERE date_local = ?').get(dateLocal).c;
    },
    minTs() {
      return db.prepare('SELECT MIN(ts) AS m FROM samples').get().m;
    },
    lastSampleBefore(ts) {
      const row = db.prepare('SELECT * FROM samples WHERE ts < ? ORDER BY ts DESC LIMIT 1').get(ts);
      return mapRow(row, true);
    },
    sinceTsOfContiguousMode(currentTs, isGridOn) {
      const opposite = isGridOn ? 0 : 1;
      const prevOpposite = db.prepare('SELECT MAX(ts) AS m FROM samples WHERE is_grid_on = ? AND ts <= ?').get(opposite, currentTs).m || 0;
      const firstSame = db.prepare('SELECT MIN(ts) AS m FROM samples WHERE ts > ? AND ts <= ? AND is_grid_on = ?').get(prevOpposite, currentTs, isGridOn ? 1 : 0).m;
      return firstSame || currentTs;
    },
  };
}
