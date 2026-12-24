import React, { useState, useEffect } from 'react';
import { X, Eye, EyeOff } from 'lucide-react';
import { useFluxStore } from '../../app/FluxContext.jsx';

export default function AuthModal() {
  const { authModalOpen, setAuthModalOpen, login, t } = useFluxStore();
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authModalOpen) { setError(''); setBusy(false); }
  }, [authModalOpen]);

  if (!authModalOpen) return null;

  const submit = async (e) => {
    e.preventDefault();
    if (!account.trim() || !password || busy) return;
    setBusy(true);
    setError('');
    try {
      await login({ account: account.trim(), password });
      setPassword('');
    } catch (err) {
      setError(err.status === 401 ? 'Invalid username or password' : (err.message || 'Sign in failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-5 bg-[#1E242C]/55 backdrop-blur-md">
      <div className="glass-panel rounded-2xl w-full max-w-[380px] p-8 relative">
        <button
          type="button"
          aria-label={t('common.close')}
          onClick={() => setAuthModalOpen(false)}
          className="absolute top-5 right-5 text-on-variant hover:text-on-surface transition"
        >
          <X size={17} />
        </button>
        <h2 className="text-[26px] font-semibold tracking-tight text-on-surface leading-tight">Flux</h2>
        <p className="text-xs text-on-variant mt-1.5 mb-8">{t('common.signInPrompt')}</p>

        <form onSubmit={submit} className="flex flex-col gap-6">
          <label className="flex flex-col gap-2">
            <span className="micro-label">{t('common.username')}</span>
            <input
              type="text"
              autoComplete="username"
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              placeholder="Enter username"
              className="bg-transparent border-b border-white/20 focus:border-champagne/70 outline-none py-1.5 text-sm text-on-surface placeholder:text-on-variant/40 transition"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="micro-label">{t('common.password')}</span>
            <span className="flex items-center gap-2 border-b border-white/20 focus-within:border-champagne/70 transition">
              <input
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="bg-transparent outline-none py-1.5 text-sm text-on-surface placeholder:text-on-variant/40 flex-1"
              />
              <button type="button" onClick={() => setShowPass((v) => !v)} className="text-on-variant hover:text-on-surface p-0.5" aria-label="Toggle password visibility">
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>

          {error && <div className="text-xs text-coral bg-coral/10 border border-coral/20 rounded-lg px-3 py-2">{error}</div>}

          <button
            type="submit"
            disabled={busy || !account.trim() || !password}
            className="mt-1 w-full py-3 rounded-xl bg-surface-pewter/75 hover:bg-surface-high text-on-surface text-sm font-medium border border-white/15 edge-lit disabled:opacity-50 transition"
          >
            {busy ? 'Signing in…' : t('common.signIn')}
          </button>
        </form>
      </div>
    </div>
  );
}
