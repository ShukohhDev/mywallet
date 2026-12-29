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
  const lastDodgeRef = useRef(0);
  const [offsetX, setOffsetX] = useState(0);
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
      setOffsetX(0);
      setDodgedCount(0);
    }
  }, [formReady]);

  function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  function handleDockPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (formReady || busy || authedSuccess) return;
    if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const now = Date.now();
    if (now - lastDodgeRef.current < 250) return;
    const dock = dockRef.current;
    const btn = btnRef.current;
    if (!dock || !btn) return;

    const dockRect = dock.getBoundingClientRect();
    const btnW = btn.offsetWidth || 140;
    const maxX = Math.max(0, (dockRect.width - btnW) / 2 - 18);
    if (maxX <= 12) return;

    const centerX = dockRect.left + dockRect.width / 2 + offsetX;
    const dx = centerX - e.clientX;
    if (Math.abs(dx) > btnW * 0.72) return;

    const nextX = offsetX >= 0 ? -maxX : maxX;
    lastDodgeRef.current = now;
    setOffsetX(Math.round(nextX));
    setDodgedCount((c) => c + 1);
  }

  function handleDockPointerLeave() {
    if (formReady) setOffsetX(0);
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
    <div className="auth-gate auth-gate-curtain">
      <div className={`auth-curtain-shell${mode === 'daftar' ? ' is-register' : ''}${authedSuccess ? ' is-auth-success' : ''}`}>
        <div className="auth-curtain" aria-hidden="true">
          <div className="auth-curtain-panel">
            <img
              src="/icon-192.png?v=20261229"
              alt=""
              className="auth-curtain-logo"
              width={72}
              height={72}
            />
            <strong className="auth-curtain-brand">My Wallet</strong>
            <p className="auth-curtain-copy">
              {mode === 'daftar'
                ? isEn
                  ? 'Already have an account? Slide back and sign in anytime.'
                  : 'Sudah punya akun? Kembali ke Masuk kapan saja.'
                : isEn
                ? 'Track pocket money, budgets, and savings effortlessly.'
                : 'Atur uang saku, anggaran, dan tabunganmu dengan rapi.'}
            </p>
          </div>
          <svg
            className="auth-curtain-wave"
            viewBox="0 0 120 600"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0,0 C75,110 20,210 72,320 C115,415 35,505 88,600 L0,600 Z" />
          </svg>
        </div>

        <form
          className={`card auth-card auth-card-curtain${authedSuccess ? ' is-auth-success' : ''}`}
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
              onClick={(e) => {
                const next: ThemeMode = currentTheme === 'dark' ? 'light' : 'dark';
                const root = document.documentElement;
                root.style.setProperty('--vt-x', `${Math.round(e.clientX)}px`);
                root.style.setProperty('--vt-y', `${Math.round(e.clientY)}px`);
                const apply = () => {
                  setCurrentTheme(next);
                  setDeviceTheme(next);
                  root.dataset.theme = next;
                };
                const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                const doc = document as Document & {
                  startViewTransition?: (cb: () => void) => void;
                };
                if (!reduced && typeof doc.startViewTransition === 'function') {
                  doc.startViewTransition(apply);
                } else {
                  apply();
                }
              }}
            >
              {currentTheme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>
            <button
              type="button"
              className={`btn-lang-toggle${lang === 'en' ? ' is-en' : ''}`}
              aria-label={isEn ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
              title={isEn ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
              onClick={() => {
                const next: Language = lang === 'id' ? 'en' : 'id';
                setLang(next);
                setDeviceLanguage(next);
                savePrefs({ language: next });
              }}
            >
              <span className="lang-slider" aria-hidden="true" />
              <span className={`lang-choice${lang === 'id' ? ' lang-active' : ''}`}>ID</span>
              <span className={`lang-choice${lang === 'en' ? ' lang-active' : ''}`}>EN</span>
            </button>
          </div>

          <div className="auth-logo-wrap auth-logo-mobile-only">
            <img
              src="/icon-192.png?v=20261229"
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
                    transform: offsetX === 0 ? undefined : `translateX(${offsetX}px)`,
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
    </div>
  );
}
