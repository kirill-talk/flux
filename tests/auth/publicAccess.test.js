import test from 'node:test';
import assert from 'node:assert/strict';
import { createContext } from '../../server/services/contextFactory.js';
import { createApp } from '../../server/app.js';

process.env.FLUX_VIEWER_PASSWORD = 'viewer-secret-123';
process.env.RELAY_TOKEN = 'relay-secret-xyz';
process.env.LUX_ACCOUNT = 'secret-owner-email@example.com';

const mockDongleLive = {
  success: true, source: 'dongle', serialNum: 'SN-SECRET-001', soc: 80, isGridOnline: true,
  vBat: 50.2, iBat: -1.7, vGrid: 228.3, fGrid: 50.0, pCharge: 0, pDisCharge: 100,
  pToUser: 200, pToGrid: 0, consumptionPower: 200, peps: 200, tinner: 28, batCapacity: 150,
  faultCode: 0, warningCode: 0, fetchedAt: Date.now(), deviceTime: '2026-12-24 12:00:00',
};

const mockCloud = {
  cookie: 'server-jession',
  async getInverterRuntime() {
    return { success: true, soc: '80%', vacr: 2283, vBat: 502, pCharge: 0, pDisCharge: 100, pToUser: 200, consumptionPower: 200, batCapacity: 150, serialNum: 'SN-SECRET-001' };
  },
  async getDayDataTable() {
    return { total: 1, rows: [{ time: '2026-12-24 11:59:00', soc: '80%', vacr: '228.3', pLoad: '200', pCharge: '0', pDisCharge: '100' }] };
  },
  async getDayChart() { return { success: true, data: [] }; },
};

const mockDongle = {
  host: '192.168.1.50', inverterSn: 'SN-SECRET-001', datalogSn: 'DONGLE-SN-9', timezoneOffsetMinutes: 120,
  lastSuccessAt: Date.now(), cachedResult: null,
  isConfigured() { return true; }, isConnected() { return true; },
  async pollSnapshot() { return { ts: Date.now(), dateStr: '2026-12-24', isGridOnline: true, live: mockDongleLive, tableRow: { time: '2026-12-24 12:00:00', vacr: '228.3', soc: 80 } }; },
  getInverterTimeInfo() { return { dateStr: '2026-12-24', timeStr: '2026-12-24 12:00:00' }; },
  getStatus() { return { dongleConnected: true, lastDongleError: 'connect ECONNREFUSED 192.168.1.50:8000' }; },
};

const fakeFetch = async () => ({
  ok: true, status: 200, headers: { get: () => null },
  text: async () => JSON.stringify({ '5.1': { today: { status: 'ScheduleApplies', slots: [{ start: 0, end: 1440, type: 'NotPlanned' }] }, tomorrow: null } }),
});

test('public vs authenticated API matrix never leaks private fields or trusts Origin absence', async (t) => {
  const ctx = createContext({ dbPath: ':memory:', role: 'dev', cloudClient: mockCloud, dongleClient: mockDongle, fetchImpl: fakeFetch });
  ctx.liveAggregator.saveToDb({ live: mockDongleLive, tableRow: { time: '2026-12-24 12:00:00', vacr: '228.3', soc: 80 }, ts: Date.now() });
  const app = createApp(ctx);
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  t.after(() => { server.close(); ctx.db.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;

  // 1. Curl-style request without Origin header must NOT be trusted for protected routes
  const noOrigin = await fetch(`${base}/api/telemetry/table?date=2026-12-24`);
  assert.equal(noOrigin.status, 401);

  const statusRes = await fetch(`${base}/api/status`);
  const statusJson = await statusRes.json();
  assert.equal(statusJson.session.authenticated, false);
  assert.ok(!JSON.stringify(statusJson).includes('secret-owner-email'));
  assert.ok(!JSON.stringify(statusJson).includes('192.168.1.50'));

  const pubRes = await fetch(`${base}/api/public/live`);
  const pub = await pubRes.json();
  assert.equal(pubRes.status, 200);
  assert.equal(pub.soc, 80);
  assert.equal(pub.source, 'dongle');
  for (const forbidden of ['serialNum', 'faultCode', 'warningCode', 'bmsBatCurrent', 'batStatus0', 'statusHex']) {
    assert.ok(!(forbidden in pub), `public payload leaked ${forbidden}`);
  }

  const schedRes = await fetch(`${base}/api/schedule`);
  assert.equal(schedRes.status, 200);
  const sched = await schedRes.json();
  assert.equal(sched.group, '5.1');
  assert.equal(sched.segments.length, 1);

  // Relay requires token
  const relayNoToken = await fetch(`${base}/api/internal/relay/live`);
  assert.equal(relayNoToken.status, 404);
  const relayOk = await fetch(`${base}/api/internal/relay/live`, { headers: { 'X-Flux-Relay-Token': 'relay-secret-xyz' } });
  assert.equal(relayOk.status, 200);

  // Viewer login -> cookie session
  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account: 'viewer', password: 'viewer-secret-123' }),
  });
  assert.equal(loginRes.status, 200);
  const setCookie = loginRes.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/);
  const cookie = setCookie.split(';')[0];

  // Guest (viewer) sees charts/series and live, but NOT raw 90-param table or CSV
  const seriesRes = await fetch(`${base}/api/telemetry/series?type=consumption&from=2026-12-24&to=2026-12-24`, { headers: { Cookie: cookie } });
  assert.equal(seriesRes.status, 200);
  const liveRes = await fetch(`${base}/api/telemetry/live`, { headers: { Cookie: cookie } });
  assert.equal(liveRes.status, 200);
  const guestStatus = await (await fetch(`${base}/api/status`, { headers: { Cookie: cookie } })).json();
  assert.equal(guestStatus.session.role, 'viewer');

  const tableRes = await fetch(`${base}/api/telemetry/table?date=2026-12-24`, { headers: { Cookie: cookie } });
  assert.equal(tableRes.status, 403);

  const csvRes = await fetch(`${base}/api/telemetry/export.csv?date=2026-12-24`, { headers: { Cookie: cookie } });
  assert.equal(csvRes.status, 403);

  // Wrong guest password -> 401, Luxpower account named 'viewer' cannot bypass
  const badGuest = await fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account: 'viewer', password: 'wrong-guest-pass' }),
  });
  assert.equal(badGuest.status, 401);

  await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: { Cookie: cookie } });
  const afterLogout = await fetch(`${base}/api/telemetry/series?type=uptime`, { headers: { Cookie: cookie } });
  assert.equal(afterLogout.status, 401);
});
