import crypto from 'node:crypto';

export const SESSION_COOKIE = 'flux_session';

export function createSessionStore({ ttlDays = 14 } = {}) {
  const ttlMs = Math.max(1, ttlDays) * 24 * 60 * 60 * 1000;
  const sessions = new Map();

  function pruneExpired(now = Date.now()) {
    for (const [token, s] of sessions) if (s.expiresAt <= now) sessions.delete(token);
  }

  return {
    create({ role = 'user', serial = null, luxCookie = null, username = null }) {
      pruneExpired();
      const token = crypto.randomBytes(32).toString('hex');
      const now = Date.now();
      const session = { token, role, serial, luxCookie, username, createdAt: now, expiresAt: now + ttlMs, verifiedAt: 0 };
      sessions.set(token, session);
      return session;
    },
    resolve(token) {
      if (!token || typeof token !== 'string') return null;
      const s = sessions.get(token);
      if (!s) return null;
      if (s.expiresAt <= Date.now()) { sessions.delete(token); return null; }
      return s;
    },
    touch(s) {
      s.expiresAt = Date.now() + ttlMs;
    },
    delete(token) {
      if (token) sessions.delete(token);
    },
    size() {
      return sessions.size;
    },
  };
}

export function readSessionToken(req) {
  const auth = req.headers.authorization;
  if (auth && /^Bearer\s+/i.test(auth)) return auth.replace(/^Bearer\s+/i, '').trim();
  const cookieHeader = req.headers.cookie || '';
  for (const part of cookieHeader.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === SESSION_COOKIE) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function setSessionCookie(req, res, token, maxAgeSec) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const secure = req.secure || proto === 'https';
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`,
  ];
  if (secure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}
