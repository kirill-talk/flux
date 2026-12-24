import { parseLocalTimeToTs, getTimeInfo } from '../../shared/timeInfo.js';

/**
 * On a fresh database (no power_source_state row yet), seeds the continuous session start
 * from Luxpower Cloud history (today and, if needed, yesterday) so an already-running Grid/EPS
 * session shows its real start time rather than container boot time.
 */
export async function seedSourceStateFromCloud({ stateRepo, cloudClient, dongleClient }) {
  const sn = dongleClient.inverterSn || process.env.LUX_INVERTER_SN;
  if (!sn || !cloudClient.cookie || stateRepo.get(sn)) return false;
  const tzOffset = dongleClient.timezoneOffsetMinutes || 120;
  const nowMs = Date.now();
  const today = getTimeInfo(tzOffset, nowMs).dateStr;
  const yesterday = getTimeInfo(tzOffset, nowMs - 86400000).dateStr;

  for (const dateStr of [today, yesterday]) {
    try {
      const data = await cloudClient.getDayDataTable(sn, dateStr, 1, 1440, null);
      const rows = (Array.isArray(data?.rows) ? data.rows : []).filter((r) => r.time);
      if (!rows.length) continue;
      const ordered = [...rows].sort((a, b) => String(a.time).localeCompare(String(b.time)));
      // Find last switch from opposite grid mode to current observed grid mode
      const last = ordered[ordered.length - 1];
      const curIsGrid = parseFloat(last.vacr) > 50;
      let switchRow = ordered[0];
      for (let i = ordered.length - 1; i >= 0; i--) {
        const isGrid = parseFloat(ordered[i].vacr) > 50;
        if (isGrid !== curIsGrid) { switchRow = ordered[i + 1] || ordered[i]; break; }
        switchRow = ordered[i];
      }
      if (dateStr === yesterday && curIsGrid !== undefined) {
        // Keep scanning older history only if yesterday's earliest point is still in today's mode
        const firstGrid = parseFloat(ordered[0].vacr) > 50;
        if (firstGrid !== curIsGrid) { /* switched during yesterday, switchRow is valid */ }
      }
      const sinceTs = parseLocalTimeToTs(switchRow.time, tzOffset);
      const soc = parseFloat(String(switchRow.soc || '').replace('%', '')) || null;
      if (Number.isFinite(sinceTs) && sinceTs <= nowMs) {
        stateRepo.upsert(sn, { mode: curIsGrid ? 'grid' : 'battery', sinceTs, startSoc: soc, updatedTs: nowMs });
        return true;
      }
    } catch { /* try older day or skip */ }
  }
  return false;
}
