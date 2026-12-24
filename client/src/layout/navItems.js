import { Contrast, BarChart3, Zap, TrendingUp, NotebookText } from 'lucide-react';

export const NAV_ITEMS = [
  { path: '/overview', key: 'nav.overview', icon: Contrast },
  { path: '/consumption', key: 'nav.consumption', icon: BarChart3 },
  { path: '/uptime', key: 'nav.uptime', icon: Zap },
  { path: '/diagnostics', key: 'nav.diagnostics', icon: TrendingUp },
  { path: '/logs', key: 'nav.logs', icon: NotebookText },
];
