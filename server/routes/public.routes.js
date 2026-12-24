import { Router } from 'express';
import { toSafeStatusPayload } from '../auth/serializers.js';

export function createPublicRouter({ liveAggregator, permissions, role }) {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, role, ts: Date.now() });
  });

  router.get('/public/live', async (req, res) => {
    try {
      const summary = await liveAggregator.getPublicLive({ session: req.session });
      res.json(summary);
    } catch {
      res.status(503).json({ error: 'Live telemetry temporarily unavailable' });
    }
  });

  router.get('/status', async (req, res) => {
    const session = req.session || permissions.sessionForReq(req);
    let meta = liveAggregator.getStatusMeta();
    if (!meta.updatedAt || Date.now() - meta.updatedAt > 60000) {
      try { await liveAggregator.getLive({ session }); } catch { /* report disconnected state */ }
      meta = liveAggregator.getStatusMeta();
    }
    res.json(toSafeStatusPayload({
      sessionView: permissions.safeSessionView(session),
      source: meta.source,
      gridOnline: meta.gridOnline,
      updatedAt: meta.updatedAt,
      role,
    }));
  });

  return router;
}
