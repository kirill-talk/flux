import crypto from 'node:crypto';

export function createHomeRelayClient() {
  const base = () => (process.env.HOME_DONGLE_UPSTREAM_URL || '').trim().replace(/\/+$/, '');
  const token = () => (process.env.RELAY_TOKEN || '').trim();

  function isConfigured() {
    return Boolean(base() && token());
  }

  async function getJson(path, timeoutMs = 4500) {
    if (!isConfigured()) throw new Error('Home relay not configured');
    const res = await fetch(`${base()}${path}`, {
      headers: { 'X-Flux-Relay-Token': token(), Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`Home relay HTTP ${res.status}`);
    return res.json();
  }

  return {
    isConfigured,
    fetchLive: () => getJson('/api/internal/relay/live', 4500),
    fetchSamplesSince: (sinceTs, limit = 1000) =>
      getJson(`/api/internal/relay/samples?sinceTs=${encodeURIComponent(sinceTs)}&limit=${limit}`, 8000),
  };
}

export function isValidRelayToken(headerToken) {
  const expected = process.env.RELAY_TOKEN || '';
  if (!expected || !headerToken) return false;
  const a = Buffer.from(String(headerToken));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
