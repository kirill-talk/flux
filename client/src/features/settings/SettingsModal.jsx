import React, { useState, useEffect } from 'react';
import { X, Download, LogOut } from 'lucide-react';
import { useFluxStore } from '../../app/FluxContext.jsx';

export default function SettingsModal() {
  const { settingsModalOpen, setSettingsModalOpen, settings, updateSettings, session, logout, t, lang, toggleLang } = useFluxStore();
  const [form, setForm] = useState(settings);
  const [saved, setSaved] = useState(false);
  const [appInfo, setAppInfo] = useState(null);

  useEffect(() => { if (settingsModalOpen) { setForm(settings); setSaved(false); } }, [settingsModalOpen, settings]);
  useEffect(() => {
    fetch('/downloads/version.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then(setAppInfo).catch(() => {});
  }, [settingsModalOpen]);

  if (!settingsModalOpen) return null;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    updateSettings({
      ...form,
      tariffDay: Number(form.tariffDay) || 4.32,
      tariffNight: Number(form.tariffNight) || 2.16,
      group: String(form.group || '').trim(),
      customApiUrl: String(form.customApiUrl || '').trim(),
      lanApiUrl: String(form.lanApiUrl || '').trim(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6 bg-[#1E242C]/60 backdrop-blur-sm overflow-y-auto">
      <div className="glass-panel rounded-2xl w-full max-w-[460px] p-6 sm:p-7 max-h-full overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <div className="text-xl font-semibold text-on-surface">Flux · {t('common.settings')}</div>
            {session.authenticated && (
              <div className="text-xs text-on-variant mt-1">{session.username || session.role} · {session.role}</div>
            )}
          </div>
          <button type="button" onClick={() => setSettingsModalOpen(false)} className="p-1 text-on-variant hover:text-on-surface"><X size={18} /></button>
        </div>

        <div className="space-y-4 text-xs">
          <Row label={t('common.language')}>
            <button type="button" onClick={toggleLang} className="glass-pill rounded-lg px-3 py-1.5 text-on-surface font-mono">{lang === 'en' ? 'UA' : 'EN'}</button>
          </Row>
          <Row label={t('settings.tariff')}>
            <div className="flex items-center gap-2">
              <input type="number" step="0.01" value={form.tariffDay} onChange={(e) => set('tariffDay', e.target.value)} className="w-20 bg-surface-low rounded px-2 py-1.5 border border-white/10 text-on-surface" />
              <input type="number" step="0.01" value={form.tariffNight} onChange={(e) => set('tariffNight', e.target.value)} className="w-20 bg-surface-low rounded px-2 py-1.5 border border-white/10 text-on-surface" />
            </div>
          </Row>
          <Row label={t('settings.outageQueue')}>
            <input type="text" value={form.group} onChange={(e) => set('group', e.target.value)} placeholder={t('settings.autoFirst')} className="w-36 bg-surface-low rounded px-2.5 py-1.5 border border-white/10 text-on-surface font-label" />
          </Row>
          <Row label="Custom API URL">
            <input type="text" value={form.customApiUrl} onChange={(e) => set('customApiUrl', e.target.value)} placeholder={t('settings.defaultOrigin')} className="w-52 bg-surface-low rounded px-2.5 py-1.5 border border-white/10 text-on-surface font-label" />
          </Row>
          <Row label="LAN API fallback URL">
            <input type="text" value={form.lanApiUrl} onChange={(e) => set('lanApiUrl', e.target.value)} placeholder="http://192.168.x.x:3001" className="w-52 bg-surface-low rounded px-2.5 py-1.5 border border-white/10 text-on-surface" />
          </Row>
        </div>

        <div className="mt-5 rounded-xl border border-white/10 bg-surface-low/60 p-3.5 flex items-center justify-between gap-3 text-xs">
          <div>
            <div className="text-on-surface font-medium">{t('settings.androidApp')}</div>
            <div className="text-on-variant mt-0.5">{appInfo ? `${t('settings.latest')}: v${appInfo.versionName || ''} (${appInfo.versionCode || ''})` : t('settings.fluxPackage')}</div>
          </div>
          <a href="/downloads/flux.apk" download className="glass-pill rounded-lg px-3 py-2 text-on-surface inline-flex items-center gap-1.5 hover:border-white/30">
            <Download size={13} /> APK
          </a>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          {session.authenticated ? (
            <button type="button" onClick={() => { setSettingsModalOpen(false); logout(); }} className="inline-flex items-center gap-1.5 text-coral hover:text-coral/80 text-xs py-2">
              <LogOut size={14} /> {t('common.signOut')}
            </button>
          ) : <span className="text-[11px] text-on-variant">{session.role === 'viewer' ? '' : t('common.notSignedIn')}</span>}
          <button type="button" onClick={save} className="px-5 py-2 rounded-xl bg-surface-pewter hover:bg-surface-high text-on-surface text-xs font-semibold border border-white/15 transition">
            {saved ? t('common.saved') : t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-on-variant">{label}</span>
      {children}
    </div>
  );
}
