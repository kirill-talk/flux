import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export function createDatabase(sqlitePath = process.env.SQLITE_PATH || './data/flux.db') {
  const resolved = sqlitePath === ':memory:' ? sqlitePath : path.resolve(sqlitePath);
  if (resolved !== ':memory:') fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const db = new Database(resolved);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  return db;
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS samples (
      ts INTEGER PRIMARY KEY,
      date_local TEXT NOT NULL,
      time_local TEXT NOT NULL,
      source TEXT NOT NULL,
      is_grid_on INTEGER NOT NULL,
      soc REAL NOT NULL DEFAULT 0,
      v_bat REAL NOT NULL DEFAULT 0,
      i_bat REAL NOT NULL DEFAULT 0,
      p_pv REAL NOT NULL DEFAULT 0,
      p_charge REAL NOT NULL DEFAULT 0,
      p_discharge REAL NOT NULL DEFAULT 0,
      p_grid_import REAL NOT NULL DEFAULT 0,
      p_grid_export REAL NOT NULL DEFAULT 0,
      p_load REAL NOT NULL DEFAULT 0,
      p_inv REAL NOT NULL DEFAULT 0,
      v_grid REAL NOT NULL DEFAULT 0,
      f_grid REAL NOT NULL DEFAULT 0,
      t_inner REAL NOT NULL DEFAULT 0,
      t_bat REAL NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_samples_date_ts ON samples(date_local, ts);
    CREATE INDEX IF NOT EXISTS idx_samples_grid_ts ON samples(is_grid_on, ts);

    CREATE TABLE IF NOT EXISTS power_source_state (
      inverter_sn TEXT PRIMARY KEY,
      mode TEXT NOT NULL,
      since_ts INTEGER NOT NULL,
      start_soc REAL,
      updated_ts INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS power_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL,
      from_mode TEXT,
      to_mode TEXT NOT NULL,
      soc REAL,
      source TEXT NOT NULL DEFAULT 'live'
    );
    CREATE INDEX IF NOT EXISTS idx_power_events_ts ON power_events(ts);

    CREATE TABLE IF NOT EXISTS schedule_cache (
      key TEXT PRIMARY KEY,
      fetched_at INTEGER NOT NULL,
      etag TEXT,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kv_cache (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
}
