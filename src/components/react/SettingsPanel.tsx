import { useRef, useState } from 'react';
import type { AppState, ColorTheme, Language, ThemeMode } from '../../types/finance';
import type { NotifyFn, UpdateStateFn } from '../../types/ui';
import { uploadBackgroundImage, clearLocalBg } from '../../lib/background';
import { isAdmin } from '../../lib/auth';
import { ThemePickerCard } from './ThemePickerCard';
import { AccountSecurityCard } from './AccountSecurityCard';

export function SettingsPanel({
  user,
  state,
  cloudStatus,
  update,
  notify,
  onColorThemeChange,
  onThemeModeChange,
  lang = 'id',
}: {
  user: string;
  state: AppState;
  cloudStatus: string;
  update: UpdateStateFn;
  notify?: NotifyFn;
  onColorThemeChange: (c: ColorTheme) => void;
  onThemeModeChange: (m: ThemeMode) => void;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const dim = state.backgroundDim ?? 45;
  const blur = state.backgroundBlur ?? 4;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify?.(isEn ? 'Please select an image file.' : 'Pilih file gambar (JPG/PNG/WebP).', {
        error: true,
      });
      return;
    }
    setUploading(true);
    try {
      const result = await uploadBackgroundImage(file);
      update((s) => ({ ...s, backgroundUrl: result.url }));
      notify?.(
        result.source === 'supabase'
          ? isEn
            ? 'Background uploaded to cloud!'
            : 'Background berhasil diunggah ke cloud!'
          : result.note ?? (isEn ? 'Background saved locally.' : 'Background disimpan lokal.'),
      );
    } catch {
      notify?.(isEn ? 'Failed to upload background.' : 'Gagal mengunggah gambar background.', {
        error: true,
      });
    } finally {
      setUploading(false);
    }
  }

  function resetBg() {
    void clearLocalBg(user);
    update((s) => ({ ...s, backgroundUrl: undefined }));
    notify?.(isEn ? 'Background reset to default.' : 'Background dikembalikan ke polos.');
  }

  return (
    <div className="settings-stack">
      <div className="split-grid-2">
        <section className="card settings-account-card" aria-label={isEn ? 'Account Info' : 'Info Akun'}>
          <header className="card-head">
            <div>
              <h2>{isEn ? 'Account Information' : 'Info Akun'}</h2>
              <p className="muted small" style={{ margin: '4px 0 0' }}>
                {isEn ? 'Summary of your active My Wallet account.' : 'Ringkasan akun My Wallet yang sedang aktif.'}
              </p>
            </div>
            <span className="chip">{isAdmin() ? 'ADMIN' : isEn ? 'Member' : 'Pengguna'}</span>
          </header>
          <div className="settings-info-grid">
            <div className="settings-info-item">
              <span className="muted small">{isEn ? 'Username' : 'Nama Pengguna'}</span>
              <strong>{user}</strong>
            </div>
            <div className="settings-info-item">
              <span className="muted small">{isEn ? 'Cloud Status' : 'Status Cloud'}</span>
              <strong>{cloudStatus === 'synced' ? 'Tersambung' : cloudStatus === 'syncing' ? 'Menyinkron…' : 'Lokal'}</strong>
            </div>
            <div className="settings-info-item">
              <span className="muted small">{isEn ? 'Transactions' : 'Total Transaksi'}</span>
              <strong>
                {state.expenses.length + state.incomes.length}{' '}
                {isEn ? 'entries' : 'catatan'}
              </strong>
            </div>
            <div className="settings-info-item">
              <span className="muted small">{isEn ? 'WhatsApp Number' : 'Nomor WhatsApp'}</span>
              <input
                className="input"
                style={{ marginTop: 4 }}
                type="tel"
                placeholder="0812xxxxxxxx"
                value={state.whatsappPhone ?? ''}
                onChange={(e) =>
                  update((s) => ({
                    ...s,
                    whatsappPhone: e.target.value.replace(/[^\d+]/g, '').slice(0, 20),
                  }))
                }
              />
            </div>
          </div>
        </section>

        <div id="slot-account-security">
          <AccountSecurityCard username={user} notify={notify} lang={lang} />
        </div>
      </div>

      <div className="split-grid-2">
        <div id="slot-theme-picker">
          <ThemePickerCard
            colorTheme={state.colorTheme ?? 'mywallet'}
            themeMode={state.theme}
            onColorThemeChange={onColorThemeChange}
            onThemeModeChange={onThemeModeChange}
            lang={lang}
          />
        </div>

        <div id="slot-settings-bg">
          <section className="card settings-bg-card" aria-label={isEn ? 'Custom Background' : 'Pilih Background'}>
            <header className="card-head">
              <div>
                <h2>{isEn ? 'Choose Background' : 'Pilih Background'}</h2>
                <p className="muted small" style={{ margin: '4px 0 0' }}>
                  {isEn
                    ? 'Upload your favorite photo to use as the website background.'
                    : 'Unggah foto pilihanmu untuk dijadikan latar belakang website.'}
                </p>
              </div>
              {state.backgroundUrl && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetBg}>
                  {isEn ? 'Reset' : 'Hapus Background'}
                </button>
              )}
            </header>

            <div
              className={`soft-dropzone${dragging ? ' is-dragging' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={isEn ? 'Upload background image' : 'Unggah gambar background'}
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void handleFile(e.dataTransfer.files?.[0]);
              }}
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleFile(file);
                }}
              />
              {state.backgroundUrl ? (
                <div className="bg-preview-wrap">
                  <img
                    src={state.backgroundUrl}
                    alt={isEn ? 'Background preview' : 'Pratinjau background'}
                    className="bg-preview-img"
                  />
                  <span className="muted small">
                    {uploading
                      ? isEn ? 'Uploading…' : 'Mengunggah…'
                      : isEn ? 'Click or drop another image to replace' : 'Klik atau seret gambar lain untuk mengganti'}
                  </span>
                </div>
              ) : (
                <div className="dropzone-empty">
                  <strong>
                    {uploading
                      ? isEn ? 'Uploading image…' : 'Mengunggah gambar…'
                      : isEn ? 'Drop image here or click to upload' : 'Seret gambar ke sini atau klik untuk unggah'}
                  </strong>
                  <span className="muted small">JPG, PNG, WebP (disimpan ke Supabase Storage / lokal)</span>
                </div>
              )}
            </div>

            <div className="bg-sliders">
              <label className="bg-slider-field">
                <span>
                  {isEn ? 'Dim Overlay' : 'Tingkat Gelap'}: <strong>{dim}%</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={85}
                  value={dim}
                  onChange={(e) => update((s) => ({ ...s, backgroundDim: Number(e.target.value) }))}
                />
              </label>
              <label className="bg-slider-field">
                <span>
                  {isEn ? 'Blur' : 'Efek Blur'}: <strong>{blur}px</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={16}
                  value={blur}
                  onChange={(e) => update((s) => ({ ...s, backgroundBlur: Number(e.target.value) }))}
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
