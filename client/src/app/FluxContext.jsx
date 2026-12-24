import React, { createContext, useCallback, useContext, useMemo, useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../shared/api/endpoints.js';
import { SETTINGS_KEY, readSettingsRaw, clearOfflineApiCache } from '../shared/api/client.js';
import { makeTranslator } from '../shared/i18n/index.js';

const DEFAULT_SETTINGS = {
  lang: 'en', tariffDay: 4.32, tariffNight: 2.16, group: '',
  customApiUrl: '', lanApiUrl: '',
};

const FluxContext = createContext(null);

export function FluxProvider({ children }) {
  const queryClient = useQueryClient();
  const [settings, setSettingsState] = useState(() => ({ ...DEFAULT_SETTINGS, ...readSettingsRaw() }));
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const statusQuery = useQuery({ queryKey: ['status'], queryFn: api.status, refetchInterval: 15000, staleTime: 5000 });
  const session = statusQuery.data?.session || { authenticated: false };

  useEffect(() => {
    document.documentElement.lang = settings.lang;
  }, [settings.lang]);

  const updateSettings = useCallback((patch) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const toggleLang = useCallback(() => {
    updateSettings({ lang: settings.lang === 'en' ? 'uk' : 'en' });
  }, [settings.lang, updateSettings]);

  const login = useCallback(async (payload) => {
    const res = await api.login(payload);
    await queryClient.invalidateQueries();
    setAuthModalOpen(false);
    return res;
  }, [queryClient]);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* clear local anyway */ }
    await clearOfflineApiCache();
    queryClient.clear();
    queryClient.setQueryData(['status'], { session: { authenticated: false } });
    await queryClient.invalidateQueries({ queryKey: ['publicLive'] });
    await queryClient.invalidateQueries({ queryKey: ['status'] });
  }, [queryClient]);

  const t = useMemo(() => makeTranslator(settings.lang), [settings.lang]);

  const value = useMemo(() => ({
    settings, updateSettings, toggleLang, t, lang: settings.lang, isEn: settings.lang === 'en',
    session, isAuthenticated: Boolean(session.authenticated), status: statusQuery.data,
    authModalOpen, setAuthModalOpen, settingsModalOpen, setSettingsModalOpen,
    login, logout,
  }), [settings, updateSettings, toggleLang, t, session, statusQuery.data, authModalOpen, settingsModalOpen, login, logout]);

  return <FluxContext.Provider value={value}>{children}</FluxContext.Provider>;
}

export function useFluxStore() {
  const ctx = useContext(FluxContext);
  if (!ctx) throw new Error('useFluxStore must be used inside FluxProvider');
  return ctx;
}
