import type { AppState, Language } from '../../types/finance';
import type { CloudStatus } from '../../store';
import { EngineStatusBadge } from '../EngineStatusBadge';
import '../../styles/beranda-modern.css';

export interface DataSummaryBarProps {
  user: string;
  state: AppState;
  cloudStatus: CloudStatus;
  lang: Language;
}

export function DataSummaryBar({ user, state, cloudStatus, lang }: DataSummaryBarProps) {
  const isEn = lang === 'en';
  const statusTone = cloudStatus === 'synced' ? 'ok' : cloudStatus === 'error' ? 'danger' : 'warn';
  const statusLabel =
    cloudStatus === 'synced'
      ? isEn ? 'Cloud synced' : 'Tersinkron'
      : cloudStatus === 'syncing'
        ? isEn ? 'Syncing...' : 'Menyinkronkan...'
        : cloudStatus === 'error'
          ? isEn ? 'Offline' : 'Offline'
          : isEn ? 'Local only' : 'Lokal saja';

  return (
    <section className="bento-wrap" aria-label={isEn ? 'Settings & Data Summary' : 'Ringkasan Pengaturan & Data'}>
      <header className="bento-hero">
        <div className="bento-hero-left">
          <div className="bento-hero-eyebrow">
            <span>{isEn ? 'Account & Data' : 'Akun & Pengaturan'}</span>
            <EngineStatusBadge />
            <span className={`bento-pill bento-pill-${statusTone}`}>{statusLabel}</span>
          </div>
          <h2 className="bento-hero-title">
            {isEn ? `Signed in as ${user}` : `Pengaturan Akun ${user}`}
          </h2>
          <p className="bento-hero-sub">
            {isEn
              ? 'Manage themes, password security, backup exports, PWA install, and activity logs.'
              : 'Atur tema tampilan, keamanan kata sandi, cadangan data, instalasi PWA, dan riwayat aktivitas.'}
          </p>
        </div>
      </header>

      <div className="bento-grid-2">
        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Stored Records' : 'Total Data Tersimpan'}</p>
            <span className="bento-pill bento-pill-ok">{state.theme === 'dark' ? 'Dark' : 'Light'}</span>
          </div>
          <p className="bento-kpi">{state.expenses.length + state.incomes.length}</p>
          <div className="bento-meta-row">
            <span>{state.expenses.length} {isEn ? 'expenses' : 'pengeluaran'}</span>
            <span>{state.incomes.length} {isEn ? 'incomes' : 'pemasukan'}</span>
          </div>
        </article>

        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Activity History' : 'Log Aktivitas'}</p>
            <span className="bento-pill bento-pill-ok">{state.colorTheme}</span>
          </div>
          <p className="bento-kpi">{state.activity.length}</p>
          <div className="bento-meta-row">
            <span>{isEn ? 'Saved safely in browser' : 'Tersimpan aman di browser'}</span>
          </div>
        </article>
      </div>
    </section>
  );
}
