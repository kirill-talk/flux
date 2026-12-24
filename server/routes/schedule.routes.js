import { Router } from 'express';

export function createScheduleRouter({ scheduleService }) {
  const router = Router();

  router.get('/schedule', async (req, res) => {
    try {
      const group = typeof req.query.group === 'string' ? req.query.group.trim() : undefined;
      const forceRefresh = Boolean(req.session) && req.query.refresh === '1';
      const view = await scheduleService.getView({ group: group || undefined, forceRefresh });
      res.set('Cache-Control', 'no-cache');
      res.json(view);
    } catch {
      res.status(503).json({ error: 'Schedule unavailable' });
    }
  });

  return router;
}
