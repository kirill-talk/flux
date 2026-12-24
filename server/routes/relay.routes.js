import { Router } from 'express';
import { isValidRelayToken } from '../services/homeRelayClient.js';

export function createRelayRouter({ dongleClient, samplesReadRepo, sourceStateService }) {
  const router = Router();

  router.use((req, res, next) => {
    if (!isValidRelayToken(req.headers['x-flux-relay-token'])) return res.status(404).end();
    next();
  });

  router.get('/live', async (_req, res) => {
    try {
      const snap = await dongleClient.pollSnapshot();
      res.json({
        ok: true, ts: snap.ts, dateStr: snap.dateStr, live: snap.live, tableRow: snap.tableRow,
        powerSource: sourceStateService.getCurrent({ isGridOnline: snap.isGridOnline, soc: snap.live.soc, nowMs: Date.now() }),
      });
    } catch {
      const cached = dongleClient.cachedResult;
      if (cached && Date.now() - dongleClient.lastSuccessAt < 120000) {
        return res.json({ ok: true, ts: cached.ts, dateStr: cached.dateStr, live: cached.live, tableRow: cached.tableRow, stale: true });
      }
      return res.status(503).json({ ok: false, error: 'Dongle unreachable' });
    }
  });

  router.get('/samples', (req, res) => {
    const sinceTs = Math.max(0, parseInt(req.query.sinceTs, 10) || 0);
    const limit = Math.min(2000, Math.max(1, parseInt(req.query.limit, 10) || 1000));
    res.json({ ok: true, rows: samplesReadRepo.rawRowsSince(sinceTs, limit) });
  });

  return router;
}
