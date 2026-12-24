import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { RefreshCw, Cloud, Network } from 'lucide-react';
import { NAV_ITEMS } from './navItems.js';
import { useFluxStore } from '../app/FluxContext.jsx';
import { usePublicLive, useNow } from '../shared/hooks/useFluxQueries.js';
import { fmtClock } from '../shared/utils/format.js';

export default function TopBar() {
  const { t, lang, toggleLang, session, setAuthModalOpen, setSettingsModalOpen } = useFluxStore();
  const live = usePublicLive();
  const now = useNow(1000);
  const data = live.data || {};
  const isDongle = data.source === 'dongle';
  const gridOnline = Boolean(data.isGridOnline);

  const clockStr = fmtClock(new Date(now)).slice(0, lang === 'en' ? 8 : 5);
  const initials = session.authenticated && session.username
    ? session.username.replace(/[^a-zA-Z]/g, '').slice(0, 2).toUpperCase() || 'KI'
    : 'KI';

  return (
    <header className="sticky top-0 z-40 h-[54px] lg:h-[52px] shrink-0 bg-[#2B313A]/60 backdrop-blur-md border-b border-white/[0.10]">
      <div className="h-full px-4 sm:px-5 lg:px-9 2xl:px-12 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 lg:gap-3.5 min-w-0">
          <Link
            to="/overview"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Flux home"
            className="font-title text-[19px] font-semibold tracking-[0.04em] text-[#F1F5F9] leading-none mr-0.5 hover:text-white transition-colors duration-state-change"
          >
            Flux
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-wider text-on-variant">
            <span className={`w-1.5 h-1.5 rounded-full ${gridOnline ? 'bg-sage shadow-[0_0_6px_#8CCDB9]' : 'bg-champagne shadow-[0_0_6px_#E2C285]'}`} />
            {data.modeKey === 'fault' ? 'FAULT' : gridOnline ? 'GRID' : 'EPS'}
          </span>
          <span className={`glass-pill rounded-full px-2 py-0.5 inline-flex items-center gap-1.5 text-[10px] font-mono tracking-wider uppercase ${isDongle ? 'text-on-surface' : 'text-on-variant'}`}>
            {isDongle ? <Network size={11} className="text-sage" /> : <Cloud size={11} className="text-ice" />}
            {isDongle ? 'LAN' : 'CLOUD'}
          </span>
        </div>

        <nav className="hidden lg:flex items-stretch self-stretch gap-2 xl:gap-4" aria-label={t('nav.primary')}>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `relative flex items-center px-3 font-title text-[13px] font-medium whitespace-nowrap transition-colors duration-state-change ${isActive ? 'text-[#F1F5F9] nav-edge-active edge-lit' : 'text-on-variant hover:text-[#F1F5F9]'}`}
            >
              {t(item.key)}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 lg:gap-3">
          <span className="hidden sm:inline-flex items-center gap-2 text-[12px] font-label tabular text-on-variant">
            <span className={`w-1.5 h-1.5 rounded-full ${live.isError || data.stale ? 'bg-champagne' : 'bg-sage'}`} />
            {clockStr}
          </span>
          <button
            type="button"
            aria-label={t('common.refresh')}
            onClick={() => live.refetch()}
            className="p-1.5 text-on-variant hover:text-on-surface transition"
          >
            <RefreshCw size={14} className={live.isFetching ? 'spin-once' : ''} />
          </button>
          <button
            type="button"
            onClick={toggleLang}
            className="hidden sm:inline-flex glass-pill rounded-md px-1.5 py-0.5 text-[11px] font-mono text-on-variant hover:text-on-surface transition"
          >
            {lang === 'en' ? 'UA' : 'EN'}
          </button>
          <button
            type="button"
            aria-label={t('common.accountAndSettings')}
            onClick={() => (session.authenticated ? setSettingsModalOpen(true) : setAuthModalOpen(true))}
            className="w-8 h-8 rounded-full glass-pill flex items-center justify-center text-[11px] font-mono text-on-surface hover:border-white/25 transition"
          >
            {initials}
          </button>
        </div>
      </div>
    </header>
  );
}
