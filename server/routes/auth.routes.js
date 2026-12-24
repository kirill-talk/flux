import { Router } from 'express';
import { setSessionCookie, readSessionToken } from '../auth/sessions.js';

export function createAuthRouter({ permissions, sessionStore, ttlDays = 14 }) {
  const router = Router();

  router.post('/auth/login', async (req, res) => {
    const { account, password, server } = req.body || {};
    if (!password) return res.status(400).json({ success: false, error: 'Password required' });

    try {
      if (account === 'viewer') {
        const session = permissions.loginAsViewer(password);
        if (!session) return res.status(401).json({ success: false, error: 'Invalid viewer password' });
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
