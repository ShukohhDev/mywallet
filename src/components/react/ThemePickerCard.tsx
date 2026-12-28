import type { ColorTheme, Language, ThemeMode } from '../../types/finance';

const COLOR_OPTIONS: Array<{
  id: ColorTheme;
  name: string;
  descId: string;
  descEn: string;
  color: string;
}> = [
  {
    id: 'mywallet',
    name: 'My Wallet Signature',
    descId: 'Hijau hutan, aksen lime segar, dan titik koin emas sesuai logo baru.',
    descEn: 'Forest green, fresh lime accents, and coin gold matching the new logo.',
    color: '#0E6B42',
  },
  {
    id: 'amber',
    name: 'Coin Amber',
    descId: 'Nuansa emas hangat yang terinspirasi koin di tengah logo.',
    descEn: 'Warm golden amber inspired by the coin emblem in the logo.',
    color: '#B45309',
  },
  {
    id: 'sapphire',
    name: 'Ocean Sapphire',
    descId: 'Biru modern bersih bergaya bank digital.',
    descEn: 'Clean modern digital banking blue.',
    color: '#1D4ED8',
  },
  {
    id: 'emerald',
    name: 'Emerald Fintech',
    descId: 'Nuansa hijau toska segar dan profesional.',
    descEn: 'Fresh and professional emerald teal nuance.',
    color: '#0F766E',
  },
  {
    id: 'sage',
    name: 'Cozy Sage',
    descId: 'Nuansa hijau zaitun lembut dan tenang di mata.',
    descEn: 'Soft and calming olive sage green nuance.',
    color: '#15803D',
  },
  {
    id: 'nordic',
    name: 'Nordic Minimalist',
    descId: 'Nuansa monokrom bersih dengan aksen dingin.',
    descEn: 'Clean monochrome nuance with cool slate tones.',
    color: '#0F172A',
  },
];

function CheckSvg() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function ThemePickerCard({
  colorTheme,
  themeMode,
  onColorThemeChange,
  onThemeModeChange,
  lang = 'id',
}: {
  colorTheme?: ColorTheme;
  themeMode?: ThemeMode;
  onColorThemeChange?: (c: ColorTheme) => void;
  onThemeModeChange?: (m: ThemeMode) => void;
  lang?: Language;
}) {
  const isEn = lang === 'en';

  return (
    <section
      className="card theme-picker-card"
      aria-label={isEn ? 'Theme and appearance settings' : 'Pengaturan tema tampilan'}
    >
      <header className="card-head">
        <div>
          <h2>{isEn ? 'Theme & Appearance' : 'Tema dan Tampilan'}</h2>
          <p className="muted small" style={{ margin: '4px 0 0' }}>
            {isEn
              ? 'Choose your favorite color palette and lighting mode.'
              : 'Pilih kombinasi warna dan pencahayaan yang paling nyaman untuk Anda.'}
          </p>
        </div>
      </header>

      <div className="theme-picker-group">
        <label className="section-title">{isEn ? 'Color Palette' : 'Pilihan Skema Warna'}</label>
        <div className="theme-grid">
          {COLOR_OPTIONS.map((opt) => {
            const isSelected = colorTheme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className={`theme-card-option${isSelected ? ' is-selected' : ''}`}
                data-theme={opt.id}
                aria-pressed={isSelected}
                onClick={() => onColorThemeChange?.(opt.id)}
              >
                <div className="theme-card-head">
                  <span
                    className="theme-swatch"
                    style={{ backgroundColor: opt.color }}
                    aria-hidden="true"
                  />
                  <strong className="theme-card-name">{opt.name}</strong>
                  {isSelected && (
                    <span className="theme-check">
                      <CheckSvg />
                    </span>
                  )}
                </div>
                <p className="theme-card-desc">{isEn ? opt.descEn : opt.descId}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="theme-picker-group" style={{ marginTop: 20 }}>
        <label className="section-title">{isEn ? 'Lighting Mode' : 'Mode Pencahayaan'}</label>
        <div className="theme-mode-row">
          <button
            type="button"
            className={`btn btn-sm btn-ghost theme-mode-btn btn-light-mode${themeMode === 'light' ? ' btn-active' : ''}`}
            aria-pressed={themeMode === 'light'}
            onClick={() => onThemeModeChange?.('light')}
          >
            {isEn ? 'Light Mode' : 'Mode Terang'}
          </button>
          <button
            type="button"
            className={`btn btn-sm btn-ghost theme-mode-btn btn-dark-mode${themeMode === 'dark' ? ' btn-active' : ''}`}
            aria-pressed={themeMode === 'dark'}
            onClick={() => onThemeModeChange?.('dark')}
          >
            {isEn ? 'Dark Mode' : 'Mode Gelap'}
          </button>
        </div>
      </div>
    </section>
  );
}
