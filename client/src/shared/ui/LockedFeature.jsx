import React from 'react';
import { Lock } from 'lucide-react';
import { useFluxStore } from '../../app/FluxContext.jsx';

export default function LockedFeature({ title, text, buttonLabel } = {}) {
  const { t, setAuthModalOpen } = useFluxStore();
  return (
    <div className="flex-1 flex items-center justify-center px-6 py-12">
      <div className="glass-panel rounded-2xl w-full max-w-[380px] p-9 text-center flex flex-col items-center gap-5 relative">
        <div className="w-11 h-11 rounded-full glass-pill flex items-center justify-center text-champagne"><Lock size={18} /></div>
        <div className="flex flex-col gap-1.5">
          <div className="text-2xl font-semibold tracking-tight text-on-surface">{title || 'Flux'}</div>
          <p className="text-[13px] text-on-variant leading-relaxed">{text || t('common.signInPrompt')}</p>
        </div>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="w-full py-3 rounded-xl bg-surface-pewter/80 hover:bg-surface-high text-on-surface font-medium text-sm border border-white/10 edge-lit transition"
        >
          {buttonLabel || t('common.signIn')}
        </button>
      </div>
    </div>
  );
}
