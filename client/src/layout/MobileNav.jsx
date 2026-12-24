import React from 'react';
import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from './navItems.js';
import { useFluxStore } from '../app/FluxContext.jsx';

export default function MobileNav() {
  const { t } = useFluxStore();
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#252B33]/95 backdrop-blur-md border-t border-white/[0.08]" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="grid grid-cols-5 h-[64px]">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink key={item.path} to={item.path} className="relative flex flex-col items-center justify-center gap-1.5 pt-1">
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2px] rounded-full bg-champagne shadow-[0_0_8px_#E2C285]" />}
                  <Icon size={20} strokeWidth={1.6} className={isActive ? 'text-on-surface' : 'text-on-variant/70'} />
                  <span className={`text-[10px] tracking-tight ${isActive ? 'text-on-surface font-medium' : 'text-on-variant/70'}`}>{t(item.key)}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
