import React from 'react';
import { Outlet } from 'react-router-dom';
import TopBar from './TopBar.jsx';
import MobileNav from './MobileNav.jsx';
import AuthModal from '../features/auth/AuthModal.jsx';
import SettingsModal from '../features/settings/SettingsModal.jsx';

export default function AppShell() {
  return (
    <div className="min-h-dvh flex flex-col">
      <TopBar />
      <main className="flex-1 flex flex-col pb-20 lg:pb-0 min-w-0 page-enter">
        <Outlet />
      </main>
      <MobileNav />
      <AuthModal />
      <SettingsModal />
    </div>
  );
}
