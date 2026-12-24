/** Syncs raw 1-minute samples from Home Dev SQLite into Prod SQLite over the relay endpoint. */
export function createHomeSampleSync({ homeRelayClient, samplesWriteRepo, samplesReadRepo, kvRepo }) {
  return {
    async syncOnce() {
      if (!homeRelayClient.isConfigured()) return 0;
      const minLocal = samplesReadRepo.minTs();
      let cursor = Number(kvRepo.get('relay:lastSampleTs') || (minLocal ? Math.max(0, minLocal - 3600000) : Date.now() - 6 * 3600000));
      let totalInserted = 0;
      for (let batch = 0; batch < 5; batch++) {
        const data = await homeRelayClient.fetchSamplesSince(cursor, 1000);
        const rows = Array.isArray(data?.rows) ? data.rows : [];
        if (!rows.length) break;
        totalInserted += samplesWriteRepo.insertRawRows(rows);
        cursor = rows[rows.length - 1].ts;
        kvRepo.set('relay:lastSampleTs', cursor);
        if (rows.length < 1000) break;
      }
      return totalInserted;
    },
  };
}
