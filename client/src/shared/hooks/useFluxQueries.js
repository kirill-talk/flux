import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/endpoints.js';
import { useFluxStore } from '../../app/FluxContext.jsx';

export function usePublicLive() {
  return useQuery({ queryKey: ['publicLive'], queryFn: api.publicLive, refetchInterval: 15000, staleTime: 4000 });
}

export function useProtectedLive(enabled = true) {
  const { isAuthenticated } = useFluxStore();
  return useQuery({
    queryKey: ['protectedLive'], queryFn: api.protectedLive,
    enabled: enabled && isAuthenticated, refetchInterval: 15000, staleTime: 4000,
  });
}

export function useScheduleQuery() {
  const { settings } = useFluxStore();
  const group = settings.group || '';
  return useQuery({
    queryKey: ['schedule', group], queryFn: () => api.schedule(group),
    refetchInterval: 5 * 60 * 1000, staleTime: 60000,
  });
}

export function useSeriesQuery(type, range, enabled = true) {
  const { isAuthenticated, settings } = useFluxStore();
  return useQuery({
    queryKey: ['series', type, range.from, range.to, settings.tariffDay, settings.tariffNight],
    queryFn: () => api.series({ type, from: range.from, to: range.to, dayRate: settings.tariffDay, nightRate: settings.tariffNight }),
    enabled: Boolean(enabled && isAuthenticated && range?.from && range?.to),
    staleTime: 30000, refetchInterval: 60000,
  });
}

export function useTableQuery({ date, page, rows = 10, mode = 'all' }, enabled = true) {
  const { isAuthenticated } = useFluxStore();
  return useQuery({
    queryKey: ['table', date, page, rows, mode],
    queryFn: () => api.table({ date, page, rows, mode }),
    enabled: Boolean(enabled && isAuthenticated && date),
    placeholderData: (prev) => prev, staleTime: 20000,
  });
}

export function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
}

/** Local ticking clock anchored to last server snapshot so seconds tick smoothly without refetch. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
