import crypto from 'node:crypto';
import LuxpowerClient from '../../src/api/luxpower.js';
import { readSessionToken } from './sessions.js';

const VERIFY_TTL_MS = 12 * 60 * 60 * 1000;

export function createPermissions({ sessionStore, cloudClient, dongleClient, baseUrl }) {
  const ownerInverterSn = () => dongleClient.inverterSn || process.env.LUX_INVERTER_SN || '';

  function sessionForReq(req) {
    return sessionStore.resolve(readSessionToken(req));
  }

  function attachSession(req, _res, next) {
    req.session = sessionForReq(req);
    next();
  }

  function requireSession(req, res, next) {
    if (!req.session) return res.status(401).json({ success: false, error: 'Authentication required' });
    next();
  }

  function isTrustedOwnerSession(session) {
    if (!session) return false;
    return session.role === 'owner' || session.role === 'viewer';
  }

  async function hasVerifiedOwnerAccess(session) {
    if (!isTrustedOwnerSession(session)) return false;
    if (session.role === 'viewer') return true; // authenticated with server-configured viewer secret
    if (!ownerInverterSn()) return false;
    if (session.verifiedAt && Date.now() - session.verifiedAt < VERIFY_TTL_MS) return true;
    try {
      const check = await cloudClient.getInverterRuntime(ownerInverterSn(), session.luxCookie || null);
      if (check && check.success !== false) {
        session.verifiedAt = Date.now();
        return true;
      }
    } catch {
      if (session.luxCookie) session.luxCookie = null;
    }
    return false;
  }

  function cloudTarget(session, querySerial = null) {
    if (!session) return null;
    const ownerSn = ownerInverterSn();
    const serial = querySerial || session.serial || ownerSn;
    const useCustomCookie = session.role === 'user' ? session.luxCookie : (session.luxCookie || null);
    return { serial, customCookie: useCustomCookie, isOwnerSn: Boolean(serial && serial === ownerSn) };
  }

  async function loginWithLuxpower({ account, password, server }) {
    const luxBase = (server && String(server).trim()) || baseUrl || process.env.LUX_BASE_URL || 'https://eu.luxpowertek.com';
    const tempClient = new LuxpowerClient(luxBase);
    const auth = await tempClient.login(account, password);
    let userSerial = null;
    let plant = null;
    const plants = auth.deviceInfo?.plants || [];
    if (plants.length > 0) {
      plant = plants[0];
      userSerial = plant.inverters?.[0]?.serialNum || null;
    }
    const ownerSn = ownerInverterSn();
    const isOwner = Boolean(userSerial && ownerSn && userSerial === ownerSn)
      || Boolean(process.env.LUX_ACCOUNT && account === process.env.LUX_ACCOUNT);
    const role = isOwner ? 'owner' : 'user';
    const session = sessionStore.create({
      role,
      serial: userSerial || (isOwner ? ownerSn : null),
      luxCookie: auth.cookie,
      username: auth.deviceInfo?.username || account,
    });
    if (isOwner) session.verifiedAt = Date.now();
    return { session, serial: session.serial, defaultSerial: userSerial, isOwner };
  }

  function loginAsViewer(password) {
    const expected = process.env.FLUX_VIEWER_PASSWORD || '';
    if (!expected || typeof password !== 'string') return null;
    const a = Buffer.from(password);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return sessionStore.create({ role: 'viewer', serial: ownerInverterSn() || null, username: 'viewer' });
  }

  function safeSessionView(session) {
    if (!session) return { authenticated: false };
    return { authenticated: true, role: session.role, username: session.username || null, serial: session.serial || null };
  }

  return { attachSession, requireSession, sessionForReq, isTrustedOwnerSession, hasVerifiedOwnerAccess, cloudTarget, loginWithLuxpower, loginAsViewer, safeSessionView };
}
