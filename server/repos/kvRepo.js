export function createKvRepo(db) {
  const getStmt = db.prepare('SELECT value_json, updated_at FROM kv_cache WHERE key = ?');
  const setStmt = db.prepare('INSERT OR REPLACE INTO kv_cache (key, value_json, updated_at) VALUES (?, ?, ?)');

  return {
    get(key, maxAgeMs = null) {
      const row = getStmt.get(key);
      if (!row) return null;
      if (maxAgeMs !== null && Date.now() - row.updated_at > maxAgeMs) return null;
      try { return JSON.parse(row.value_json); } catch { return null; }
    },
    getEntry(key) {
      const row = getStmt.get(key);
      if (!row) return null;
      try { return { value: JSON.parse(row.value_json), updatedAt: row.updated_at }; } catch { return null; }
    },
    set(key, value) {
      setStmt.run(key, JSON.stringify(value), Date.now());
    },
  };
}
