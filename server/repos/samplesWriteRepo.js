export function createSamplesWriteRepo(db) {
  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO samples (
      ts, date_local, time_local, source, is_grid_on, soc, v_bat, i_bat,
      p_pv, p_charge, p_discharge, p_grid_import, p_grid_export, p_load, p_inv,
      v_grid, f_grid, t_inner, t_bat, payload_json
    ) VALUES (
      @ts, @dateLocal, @timeLocal, @source, @isGridOn, @soc, @vBat, @iBat,
      @pPv, @pCharge, @pDisCharge, @pGridImport, @pGridExport, @pLoad, @pInv,
      @vGrid, @fGrid, @tInner, @tBat, @payloadJson
    )
  `);
  const pruneStmt = db.prepare('DELETE FROM samples WHERE ts < ?');

  return {
    /** Saves a recorded sample. Returns true when a new row was inserted. */
    saveSample({ ts, dateLocal, timeLocal, source, live, tableRow }) {
      const b = live.balance || {};
      const gridImport = live.pToUser || b.gridImportW || 0;
      const gridExport = live.pToGrid || b.gridExportW || 0;
      const info = insertStmt.run({
        ts: Math.round(ts),
        dateLocal,
        timeLocal: timeOnlyOf(timeLocal),
        source: source || live.source || 'unknown',
        isGridOn: live.isGridOnline ? 1 : 0,
        soc: Number(live.soc) || 0,
        vBat: Number(live.vBat) || 0,
        iBat: Number(live.iBat) || 0,
        pPv: Math.round(live.ppv || 0),
        pCharge: Math.round(live.pCharge || 0),
        pDisCharge: Math.round(live.pDisCharge || 0),
        pGridImport: Math.round(gridImport || 0),
        pGridExport: Math.round(gridExport || 0),
        pLoad: Math.round(b.homeW ?? live.consumptionPower ?? 0),
        pInv: Math.round(live.pinv || 0),
        vGrid: Number(live.vGrid) || 0,
        fGrid: Number(live.fGrid) || 0,
        tInner: Number(live.tinner) || 0,
        tBat: Number(live.tBat) || 0,
        payloadJson: JSON.stringify(tableRow || {}),
      });
      return info.changes > 0;
    },
    insertRawRows(rows) {
      const rawStmt = db.prepare(`
        INSERT OR IGNORE INTO samples (
          ts, date_local, time_local, source, is_grid_on, soc, v_bat, i_bat,
          p_pv, p_charge, p_discharge, p_grid_import, p_grid_export, p_load, p_inv,
          v_grid, f_grid, t_inner, t_bat, payload_json
        ) VALUES (
          @ts, @date_local, @time_local, @source, @is_grid_on, @soc, @v_bat, @i_bat,
          @p_pv, @p_charge, @p_discharge, @p_grid_import, @p_grid_export, @p_load, @p_inv,
          @v_grid, @f_grid, @t_inner, @t_bat, @payload_json
        )
      `);
      const tx = db.transaction((items) => items.reduce((acc, r) => acc + rawStmt.run(r).changes, 0));
      return tx(rows || []);
    },
    pruneOlderThan(retentionDays = 90, nowMs = Date.now()) {
      return pruneStmt.run(nowMs - retentionDays * 86400 * 1000).changes;
    },
  };
}

function timeOnlyOf(timeStr) {
  const s = String(timeStr || '');
  const parts = s.split(' ');
  return (parts.length > 1 ? parts[1] : s).slice(0, 8);
}
