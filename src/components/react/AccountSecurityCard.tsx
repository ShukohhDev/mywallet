import { useState } from 'react';
import type { Language } from '../../types/finance';
import type { NotifyFn } from '../../types/ui';
import { changePassword } from '../../lib/auth';

function LockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export function AccountSecurityCard({
  username,
  notify,
  lang = 'id',
}: {
  username: string;
  notify?: NotifyFn;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const [isOpen, setIsOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage('');

    if (!oldPassword) {
      setErrorMessage(isEn ? 'Current password is required.' : 'Kata sandi saat ini harus diisi.');
      return;
    }
    if (newPassword.length < 4) {
      setErrorMessage(isEn ? 'New password must be at least 4 characters.' : 'Kata sandi baru minimal 4 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage(
        isEn ? 'New password confirmation does not match.' : 'Konfirmasi kata sandi baru tidak cocok.',
      );
      return;
    }

    setLoading(true);
    const err = await changePassword(username, oldPassword, newPassword);
    setLoading(false);

    if (err) {
      setErrorMessage(err);
      notify?.(err, { error: true });
    } else {
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setIsOpen(false);
      notify?.(
        isEn ? 'Account password updated successfully!' : 'Kata sandi akun berhasil diperbarui!',
      );
    }
  }

  return (
    <section
      className="card account-security-card"
      aria-label={isEn ? 'Account Security' : 'Keamanan Akun'}
    >
      <header className="card-head">
        <div className="security-title-wrap">
          <span className="security-icon">
            <LockIcon />
          </span>
          <div>
            <h3>{isEn ? 'Account Security' : 'Keamanan Akun'}</h3>
            <span className="muted small">
              {isEn ? `Manage password for ${username}` : `Kelola kata sandi akun ${username}`}
            </span>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-toggle-security"
          onClick={() => {
            setIsOpen((v) => !v);
            setErrorMessage('');
          }}
        >
          {isOpen ? (isEn ? 'Close' : 'Tutup') : isEn ? 'Change Password' : 'Ubah Kata Sandi'}
        </button>
      </header>

      {isOpen && (
        <form className="security-form" id="form-security" onSubmit={(e) => void handleSubmit(e)}>
          <div className="field">
            <label htmlFor="old-pass">{isEn ? 'Current Password' : 'Kata Sandi Saat Ini'}</label>
            <input
              id="old-pass"
              className="input"
              type="password"
              placeholder={isEn ? 'Enter current password' : 'Masukkan kata sandi lama'}
              value={oldPassword}
              disabled={loading}
              autoComplete="current-password"
              onChange={(e) => setOldPassword(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="new-pass">{isEn ? 'New Password' : 'Kata Sandi Baru'}</label>
            <input
              id="new-pass"
              className="input"
              type="password"
              placeholder={isEn ? 'At least 4 characters' : 'Minimal 4 karakter'}
              value={newPassword}
              disabled={loading}
              autoComplete="new-password"
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="confirm-pass">
              {isEn ? 'Confirm New Password' : 'Konfirmasi Kata Sandi Baru'}
            </label>
            <input
              id="confirm-pass"
              className="input"
              type="password"
              placeholder={isEn ? 'Repeat new password' : 'Ulangi kata sandi baru'}
              value={confirmPassword}
              disabled={loading}
              autoComplete="new-password"
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          {errorMessage && <p className="text-danger small">{errorMessage}</p>}

          <div className="security-form-actions">
            <button type="submit" className="btn btn-sm" disabled={loading}>
              {loading
                ? isEn ? 'Saving...' : 'Menyimpan...'
                : isEn ? 'Save Password' : 'Simpan Kata Sandi'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-cancel-security"
              disabled={loading}
              onClick={() => {
                setIsOpen(false);
                setErrorMessage('');
              }}
            >
              {isEn ? 'Cancel' : 'Batal'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
