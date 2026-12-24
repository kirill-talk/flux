import React from 'react';
import { useScheduleQuery } from '../../shared/hooks/useFluxQueries.js';

/**
 * Reserved module for the detailed planned-outage graph page (route #/schedule).
 * Data hook already uses the shared cached /api/schedule contract (on/off/maybe + emergency).
 */
export default function SchedulePage() {
  const { data } = useScheduleQuery();
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="glass-panel rounded-2xl p-8 max-w-md w-full">
        <div className="text-xl font-semibold text-on-surface">Flux · График отключений</div>
        <p className="text-xs text-on-variant mt-2">
          Detailed schedule page slot reserved for upcoming design. Queue: {data?.group || '—'} · source: {data?.source || 'cache'}.
        </p>
      </div>
    </div>
  );
}
