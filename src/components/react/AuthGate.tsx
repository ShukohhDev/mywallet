import { useEffect, useRef, useState } from 'react';
import type { Language, ThemeMode } from '../../types/finance';
import { accountNames, hasAccounts, login, register } from '../../lib/auth';
import { loadState, saveState } from '../../lib/storage';
import { appendActivity } from '../../lib/activity';
import { getSupabaseClient } from '../../lib/supabase';
import { pullStateFromCloud } from '../../lib/cloudSync';
import {
  loadPrefs,
  savePrefs,
  getDeviceColorTheme,
  getDeviceTheme,
  setDeviceTheme,
} from '../../lib/prefs';
import { translate, getDeviceLanguage, setDeviceLanguage } from '../../lib/i18n';
import { CheckIcon, EyeOffIcon, EyeOpenIcon, MoonIcon, SunIcon } from './icons';

export function AuthGate({ onAuthed }: { onAuthed: (username: string) => void }) {
  const [lang, setLang] = useState<Language>(() => loadPrefs().language ?? getDeviceLanguage());
  const [currentTheme, setCurrentTheme] = useState<ThemeMode>(() => getDeviceTheme());
  const [mode, setMode] = useState<'masuk' | 'daftar'>(() => (hasAccounts() ? 'masuk' : 'daftar'));
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [authedSuccess, setAuthedSuccess] = useState(false);

  // Catch-the-button playful state (mouse-only; keyboard & touch never blocked)
  const dockRef = useRef<HTMLDivElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState<{ x: number; y: number; rot: number }>({ x: 0, y: 0, rot: 0 });
  const [dodgedCount, setDodgedCount] = useState(0);

  const isEn = lang === 'en';
  const first = !hasAccounts();
  const names = accountNames();

  const userValid = username.trim().length > 0;
  const passValid = mode === 'daftar' ? password.length >= 4 : password.length > 0;
  const formReady = userValid && passValid;
  const filledCount = Number(userValid) + Number(passValid);

  useEffect(() => {
    document.documentElement.dataset.colorTheme = getDeviceColorTheme();
  }, []);

  useEffect(() => {
    if (formReady) {
      setOffset({ x: 0, y: 0, rot: 0 });
      setDodgedCount(0);
    }
  }, [formReady]);

  function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  function handleDockPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (formReady || busy || authedSuccess) return;
    if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const dock = dockRef.current;
    const btn = btnRef.current;
    if (!dock || !btn) return;

    const dockRect = dock.getBoundingClientRect();
    const btnW = btn.offsetWidth || 120;
    const btnH = btn.offsetHeight || 42;
    const maxX = Math.max(0, (dockRect.width - btnW) / 2 - 18);
    const maxY = Math.max(0, (dockRect.height - btnH) / 2 - 12);
    if (maxX <= 6) return;

    const centerX = dockRect.left + dockRect.width / 2 + offset.x;
    const centerY = dockRect.top + dockRect.height / 2 + offset.y;
    const dx = centerX - e.clientX;
    const dy = centerY - e.clientY;
    const dist = Math.hypot(dx, dy);
    const triggerRadius = Math.max(btnW * 0.65, 86);
    if (dist > triggerRadius) return;

    const normX = dist > 1 ? dx / dist : (Math.random() > 0.5 ? 1 : -1);
    const normY = dist > 1 ? dy / dist : 0;
    let nextX = offset.x + normX * 92;
    let nextY = offset.y + normY * 22;

    if (Math.abs(nextX) > maxX) nextX = offset.x >= 0 ? -maxX * 0.85 : maxX * 0.85;
    nextY = Math.max(-maxY, Math.min(maxY, nextY));
    const rot = Math.max(-7, Math.min(7, (nextX / maxX) * 6));

    setOffset({ x: Math.round(nextX), y: Math.round(nextY), rot: Number(rot.toFixed(1)) });
    setDodgedCount((c) => c + 1);
  }

  function handleDockPointerLeave() {
    if (formReady) setOffset({ x: 0, y: 0, rot: 0 });
  }

  function finishAuth(u: string) {
    if (import.meta.env?.MODE === 'test' || prefersReducedMotion()) {
      onAuthed(u);
      return;
    }
    setAuthedSuccess(true);
    window.setTimeout(() => onAuthed(u), 380);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || authedSuccess) return;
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
          finishAuth(u);
          return;
        }
      } catch {
        // fallback ke penyimpanan lokal
      }
    }

    saveState(appendActivity(loadState(), 'login', `Masuk ke akun ${u}`));
    setBusy(false);
    finishAuth(u);
  }

  const chaseHint = formReady
    ? isEn ? 'Ready. Click or press Enter to continue.' : 'Siap! Klik atau tekan Enter untuk masuk.'
    : filledCount === 1
    ? isEn ? 'Almost there, the button is getting tired.' : 'Hampir siap, tombolnya mulai lelah.'
    : dodgedCount > 0
    ? isEn ? 'Fill both fields to calm the button down.' : 'Isi kedua kolom dulu biar tombolnya tenang.'
    : isEn ? 'Fill both fields and the button will sit still.' : 'Isi nama pengguna dan kata sandi dulu ya.';

  return (
    <div className="auth-gate">
      <form
        className={`card auth-card${authedSuccess ? ' is-auth-success' : ''}`}
        onSubmit={(e) => void handleSubmit(e)}
      >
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
            src="/icon-192.png?v=20261228"
            alt="Logo My Wallet"
            className="auth-logo-img"
            width={64}
            height={64}
          />
        </div>
        <h2 className="auth-title">
          {authedSuccess
            ? isEn ? "You're in!" : 'Berhasil masuk!'
            : mode === 'daftar'
            ? isEn ? 'Create Account' : 'Buat Akun'
            : translate('auth.welcome', lang)}
        </h2>
        <p className="auth-sub">
          {authedSuccess
            ? isEn ? 'Opening your wallet…' : 'Membuka My Wallet…'
            : first
            ? translate('auth.tagline', lang)
            : mode === 'masuk'
            ? isEn
              ? 'Sign in with your registered account.'
              : 'Login dengan akun yang sudah anda daftarkan.'
            : isEn
            ? 'Create a new account here, fast and simple!'
            : 'Bikin akun baru di sini yuk, praktis dan cepat!'}
        </p>

        {authedSuccess ? (
          <div className="auth-success-state" role="status" aria-live="polite">
            <span className="auth-success-circle" aria-hidden="true">
              <CheckIcon size={32} />
            </span>
          </div>
        ) : (
          <>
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
              <div className={`auth-input-wrap${userValid ? ' is-valid' : ''}`}>
                <input
                  id="auth-user"
                  className="input"
                  value={username}
                  autoComplete="username"
                  maxLength={24}
                  placeholder={isEn ? 'e.g. yourname' : 'mis. namakamu'}
                  onChange={(e) => setUsername(e.target.value)}
                />
                {userValid && (
                  <span className="auth-valid-dot" aria-hidden="true">
                    <CheckIcon size={12} />
                  </span>
                )}
              </div>
            </div>

            <div className="field">
              <label htmlFor="auth-pass">{isEn ? 'Password' : 'Kata sandi'}</label>
              <div className={`pass-wrap auth-input-wrap${passValid ? ' is-valid' : ''}`}>
                <input
                  id="auth-pass"
                  className="input"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  autoComplete={mode === 'daftar' ? 'new-password' : 'current-password'}
                  placeholder={mode === 'daftar' ? (isEn ? 'Min. 4 characters' : 'Min. 4 karakter') : '••••••••'}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {passValid && (
                  <span className="auth-valid-dot auth-valid-dot-pass" aria-hidden="true">
                    <CheckIcon size={12} />
                  </span>
                )}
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

            <div
              ref={dockRef}
              className={`auth-cta-dock${formReady ? ' is-ready' : ''}`}
              onPointerMove={handleDockPointerMove}
              onPointerLeave={handleDockPointerLeave}
            >
              <button
                ref={btnRef}
                className={`btn auth-submit${formReady ? ' is-ready' : ' is-shy'}`}
                type="submit"
                disabled={busy}
                style={{
                  transform:
                    offset.x === 0 && offset.y === 0 && offset.rot === 0
                      ? 'none'
                      : `translate(${offset.x}px, ${offset.y}px) rotate(${offset.rot}deg)`,
                }}
              >
                {busy
                  ? isEn ? 'Processing…' : 'Memproses…'
                  : mode === 'daftar'
                  ? isEn ? 'Register & Get Started' : 'Daftar & Mulai'
                  : isEn ? 'Sign In' : 'Masuk'}
              </button>
            </div>

            <div className="auth-chase-hint" aria-live="polite">
              <span className={`auth-status-dot${formReady ? ' is-ready' : ''}`} aria-hidden="true" />
              <span>{chaseHint}</span>
            </div>
            <p className="auth-kbd-hint muted small">
              <kbd>Tab</kbd> {isEn ? 'focus' : 'fokus'} · <kbd>Enter</kbd> {isEn ? 'submit' : 'kirim'}
            </p>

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
          </>
        )}
      </form>
    </div>
  );
}
