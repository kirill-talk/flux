import { apiJson } from './client.js';

export const api = {
  status: () => apiJson('/status'),
  publicLive: () => apiJson('/public/live'),
  protectedLive: () => apiJson('/telemetry/live'),
  login: (payload) => apiJson('/auth/login', { method: 'POST', body: payload }),
  logout: () => apiJson('/auth/logout', { method: 'POST', body: {} }),
  schedule: (group) => apiJson(`/schedule${group ? `?group=${encodeURIComponent(group)}` : ''}`),
  series: ({ type, from, to, dayRate, nightRate }) => {
    const q = new URLSearchParams({ type, from, to });
    if (dayRate) q.set('dayRate', dayRate);
    if (nightRate) q.set('nightRate', nightRate);
    return apiJson(`/telemetry/series?${q.toString()}`);
  },
  table: ({ date, page = 1, rows = 10, mode = 'all' }) =>
    apiJson(`/telemetry/table?date=${encodeURIComponent(date)}&page=${page}&rows=${rows}&mode=${encodeURIComponent(mode)}`),
};
