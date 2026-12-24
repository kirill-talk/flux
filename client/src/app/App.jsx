import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AppShell from '../layout/AppShell.jsx';
import OverviewPage from '../features/overview/OverviewPage.jsx';
import ConsumptionPage from '../features/consumption/ConsumptionPage.jsx';
import UptimePage from '../features/uptime/UptimePage.jsx';
import DiagnosticsPage from '../features/diagnostics/DiagnosticsPage.jsx';
import LogsPage from '../features/logs/LogsPage.jsx';
import { FEATURE_SCHEDULE_PAGE } from '../config/features.js';

const LazySchedulePage = lazy(() => import('../features/schedule/SchedulePage.jsx'));

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/overview" element={<OverviewPage />} />
        <Route path="/consumption" element={<ConsumptionPage />} />
        <Route path="/uptime" element={<UptimePage />} />
        <Route path="/diagnostics" element={<DiagnosticsPage />} />
        <Route path="/logs" element={<LogsPage />} />
        <Route
          path="/schedule"
          element={FEATURE_SCHEDULE_PAGE
            ? <Suspense fallback={null}><LazySchedulePage /></Suspense>
            : <Navigate to="/overview" replace />}
        />
        <Route path="/" element={<Navigate to="/overview" replace />} />
        <Route path="*" element={<Navigate to="/overview" replace />} />
      </Route>
    </Routes>
  );
}
