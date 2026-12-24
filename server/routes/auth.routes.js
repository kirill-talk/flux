import { Router } from 'express';
import { setSessionCookie, readSessionToken } from '../auth/sessions.js';

export function createAuthRouter({ permissions, sessionStore, ttlDays = 14 }) {
  const router = Router();
  const guestFails = new Map(); // ip -> { count, resetAt } — basic brute-force guard for guest password
  const WINDOW_MS = 10 * 60 * 1000;
  const MAX_FAILS = 20;

  router.post('/auth/login', async (req, res) => {
    const { account, password, server } = req.body || {};
    if (!password) return res.status(400).json({ success: false, error: 'Password required' });

    try {
      if (account === 'viewer') {
        const ip = req.ip || req.socket?.remoteAddress || 'unknown';
        const rec = guestFails.get(ip);
        const now = Date.now();
        if (rec && now < rec.resetAt && rec.count >= MAX_FAILS) {
          return res.status(429).json({ success: false, error: 'Too many attempts, try again later' });
        }
        const session = permissions.loginAsViewer(password);
        if (!session) {
          guestFails.set(ip, rec && now < rec.resetAt ? { count: rec.count + 1, resetAt: rec.resetAt } : { count: 1, resetAt: now + WINDOW_MS });
          return res.status(401).json({ success: false, error: 'Invalid guest password' });
        }
        guestFails.delete(ip);
        setSessionCookie(req, res, session.token, ttlDays * 86400);
        return res.json({ success: true, role: session.role, serial: session.serial, session: permissions.safeSessionView(session) });
      }
      if (!account) return res.status(400).json({ success: false, error: 'Account and password required' });
      const result = await permissions.loginWithLuxpower({ account, password, server });
      setSessionCookie(req, res, result.session.token, ttlDays * 86400);
      return res.json({
        success: true,
        role: result.session.role,
        serial: result.session.serial,
        defaultSerial: result.defaultSerial || result.session.serial,
        account,
        session: permissions.safeSessionView(result.session),
      });
    } catch (err) {
      const status = err.status === 401 ? 401 : 500;
      res.status(status).json({ success: false, error: status === 401 ? 'Invalid username or password' : 'Authentication service unavailable' });
    }
  });

  router.post('/auth/logout', (req, res) => {
    sessionStore.delete(readSessionToken(req));
    setSessionCookie(req, res, '', 0);
    res.json({ success: true });
  });

  router.get('/auth/me', (req, res) => {
    res.json({ success: true, session: permissions.safeSessionView(req.session || permissions.sessionForReq(req)) });
  });

  return router;
}
