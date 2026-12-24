import { get as idbGet, set as idbSet, clear as idbClear } from 'idb-keyval';

const DEFAULT_TIMEOUT_MS = 8000;
export const SETTINGS_KEY = 'flux-settings-v1';

export function readSettingsRaw() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch { return {}; }
}

function normalizeBase(url) {
  const s = String(url || '').trim().replace(/\/+$/, '');
  if (!s) return '';
  return s.endsWith('/api') ? s : `${s}/api`;
}

export function getPrimaryApiBase() {
  const s = readSettingsRaw();
  return normalizeBase(s.customApiUrl) || normalizeBase(import.meta.env.VITE_API_BASE_URL) || '/api';
}

function getApiCandidates() {
  const primary = getPrimaryApiBase();
  const s = readSettingsRaw();
  const extra = normalizeBase(s.lanApiUrl);
  return [...new Set([primary, extra].filter(Boolean))];
}

async function doFetch(base, path, options = {}) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const headers = { ...(options.headers || {}) };
  let body = options.body;
  if (body !== undefined && body !== null && typeof body === 'object' && !(body instanceof Blob)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || DEFAULT_TIMEOUT_MS);
  if (options.signal) options.signal.addEventListener('abort', () => controller.abort(), { once: true });

  try {
    const res = await fetch(`${base}${cleanPath}`, {
      method: options.method || (body !== undefined ? 'POST' : 'GET'),
      headers,
      body,
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

function cacheKeyFor(path, options) {
  const qs = options.body ? JSON.stringify(options.body) : '';
  return `flux:apicache:${getPrimaryApiBase()}${path}${qs}`;
}

export async function apiJson(path, options = {}) {
  const candidates = getApiCandidates();
  let lastError = null;

  for (const base of candidates) {
    try {
      const res = await doFetch(base, path, options);
      const isJson = (res.headers.get('content-type') || '').includes('application/json');
      const payload = isJson ? await res.json().catch(() => ({})) : null;

      if (res.status === 401 || res.status === 403 || (res.status >= 400 && res.status < 500)) {
        const err = new Error(payload?.error || `HTTP ${res.status}`);
        err.status = res.status;
        throw err; // do not fail over to another origin on 4xx
      }
      if (!res.ok) {
        lastError = new Error(payload?.error || `HTTP ${res.status}`);
        continue; // try next candidate on 5xx
      }
      if ((options.method || 'GET') === 'GET' && payload && typeof payload === 'object') {
        idbSet(cacheKeyFor(path, options), { value: payload, cachedAt: Date.now() }).catch(() => {});
      }
      return payload;
    } catch (err) {
      lastError = err;
      if (err.status && err.status >= 400 && err.status < 500) throw err;
    }
  }

  // Offline fallback for GET requests (served with __cachedAt marker)
  if ((options.method || 'GET') === 'GET') {
    try {
      const entry = await idbGet(cacheKeyFor(path, options));
      if (entry?.value && typeof entry.value === 'object') {
        return { ...entry.value, __cachedAt: entry.cachedAt };
      }
    } catch { /* IDB unavailable */ }
  }
  throw lastError || new Error('Network unavailable');
}

export async function downloadCsvFile(date) {
  const base = getPrimaryApiBase();
  const res = await doFetch(base, `/telemetry/export.csv?date=${encodeURIComponent(date)}`);
  if (!res.ok) throw new Error(`CSV export failed (HTTP ${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `flux-telemetry-${date}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function clearOfflineApiCache() {
  return idbClear().catch(() => {});
}
