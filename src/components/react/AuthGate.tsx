import { useState } from 'react';
import type { Language, ThemeMode } from '../../types/finance';
import { accountNames, hasAccounts, login, register } from '../../lib/auth';
import { loadState, saveState } from '../../lib/storage';
import { appendActivity } from '../../lib/activity';
import { getSupabaseClient } from '../../lib/supabase';
import { pullStateFromCloud } from '../../lib/cloudSync';
import { loadPrefs, savePrefs, getDeviceTheme, setDeviceTheme } from '../../lib/prefs';
import { translate, getDeviceLanguage, setDeviceLanguage } from '../../lib/i18n';
import { EyeOffIcon, EyeOpenIcon, MoonIcon, SunIcon } from './icons';

export function AuthGate({ onAuthed }: { onAuthed: (username: string) => void }) {
  const [lang, setLang] = useState<Language>(() => loadPrefs().language ?? getDeviceLanguage());
  const [currentTheme, setCurrentTheme] = useState<ThemeMode>(() => getDeviceTheme());
  const [mode, setMode] = useState<'masuk' | 'daftar'>(() => (hasAccounts() ? 'masuk' : 'daftar'));
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isEn = lang === 'en';
  const first = !hasAccounts();
  const names = accountNames();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const u = username.trim();
    const p = password;
    setUsername(u);
    setError('');
    setBusy(true);

    const failure = mode === 'daftar' ? await register(u, p) : await login(u, p);
    if (failure) {
      setBusy(false);
      setError(failure);
      return;
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const cloudRes = await pullStateFromCloud(u);
        if (cloudRes.success && cloudRes.state) {
          saveState(appendActivity(cloudRes.state, 'login', `Masuk ke akun ${u}`));
          setBusy(false);
          onAuthed(u);
          return;
        }
      } catch {
        // fallback ke penyimpanan lokal
      }
    }

    saveState(appendActivity(loadState(), 'login', `Masuk ke akun ${u}`));
    setBusy(false);
    onAuthed(u);
  }

  return (
    <div className="auth-gate">
      <form className="card auth-card" onSubmit={(e) => void handleSubmit(e)}>
        <div className="auth-top-actions">
          <button
            type="button"
            className="btn-auth-theme"
            id="btn-auth-theme"
            aria-label={isEn ? 'Toggle theme' : 'Ganti tema'}
            title={
              currentTheme === 'dark'
                ? isEn ? 'Switch to light mode' : 'Ganti ke mode terang'
                : isEn ? 'Switch to dark mode' : 'Ganti ke mode gelap'
            }
            onClick={() => {
              const next: ThemeMode = currentTheme === 'dark' ? 'light' : 'dark';
              setCurrentTheme(next);
              setDeviceTheme(next);
              document.documentElement.dataset.theme = next;
            }}
          >
            {currentTheme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <button
            type="button"
            className="btn-lang-toggle"
            aria-label={isEn ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
            title={isEn ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
            onClick={() => {
              const next: Language = lang === 'id' ? 'en' : 'id';
              setLang(next);
              setDeviceLanguage(next);
              savePrefs({ language: next });
            }}
          >
            <span className={`lang-choice${lang === 'id' ? ' lang-active' : ''}`}>ID</span>
            <span className="lang-sep">|</span>
            <span className={`lang-choice${lang === 'en' ? ' lang-active' : ''}`}>EN</span>
          </button>
        </div>

        <div className="auth-logo-wrap">
          <img
            src="/icon-192.png"
            alt="Logo Kalkulator Uang Jajan"
            className="auth-logo-img"
            width={64}
            height={64}
          />
        </div>
        <h2 className="auth-title">
          {mode === 'daftar' ? (isEn ? 'Create Account' : 'Buat Akun') : translate('auth.welcome', lang)}
        </h2>
        <p className="auth-sub">
          {first
            ? translate('auth.tagline', lang)
            : mode === 'masuk'
            ? isEn
              ? 'Sign in with your registered account.'
              : 'Login dengan akun yang sudah anda daftarkan.'
            : isEn
            ? 'Create a new account here, fast and simple!'
            : 'Bikin akun baru di sini yuk, praktis dan cepat!'}
        </p>

        <div className="auth-modes">
          <button
            type="button"
            className={`chip btn-mode-masuk${mode === 'masuk' ? ' chip-on' : ''}`}
            onClick={() => {
              setMode('masuk');
              setError('');
            }}
          >
            {translate('auth.loginTab', lang)}
          </button>
          <button
            type="button"
            className={`chip btn-mode-daftar${mode === 'daftar' ? ' chip-on' : ''}`}
            onClick={() => {
              setMode('daftar');
              setError('');
            }}
          >
            {translate('auth.registerTab', lang)}
          </button>
        </div>

        <div className="field">
          <label htmlFor="auth-user">{isEn ? 'Username' : 'Nama pengguna'}</label>
          <input
            id="auth-user"
            className="input"
            value={username}
            autoComplete="username"
            maxLength={24}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="auth-pass">{isEn ? 'Password' : 'Kata sandi'}</label>
          <div className="pass-wrap">
            <input
              id="auth-pass"
              className="input"
              type={showPass ? 'text' : 'password'}
              value={password}
              autoComplete={mode === 'daftar' ? 'new-password' : 'current-password'}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="pass-eye"
              aria-label={
                showPass
                  ? isEn ? 'Hide password' : 'Sembunyikan kata sandi'
                  : isEn ? 'Show password' : 'Tampilkan kata sandi'
              }
              title={
                showPass
                  ? isEn ? 'Hide password' : 'Sembunyikan kata sandi'
                  : isEn ? 'Show password' : 'Tampilkan kata sandi'
              }
              onClick={() => setShowPass((v) => !v)}
            >
              {showPass ? <EyeOffIcon /> : <EyeOpenIcon />}
            </button>
          </div>
        </div>

        {error !== '' && <p className="auth-error">{error}</p>}

        <button className="btn auth-submit" type="submit" disabled={busy}>
          {busy
            ? isEn ? 'Processing…' : 'Memproses…'
            : mode === 'daftar'
            ? isEn ? 'Register & Get Started' : 'Daftar & Mulai'
            : isEn ? 'Sign In' : 'Masuk'}
        </button>

        {!first && names.length > 0 && (
          <div className="auth-existing">
            <span className="muted small">
              {isEn ? 'Accounts on this device:' : 'Akun di perangkat ini:'}
            </span>
            <div className="auth-names">
              {names.map((name) => (
                <button
                  key={name}
                  type="button"
                  className="chip btn-pick-account"
                  data-name={name}
                  onClick={() => {
                    setUsername(name);
                    setMode('masuk');
                    setError('');
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
