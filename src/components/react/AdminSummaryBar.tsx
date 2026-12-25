import type { Language } from '../../types/finance';
import { EngineStatusBadge } from '../EngineStatusBadge';
import '../../styles/beranda-modern.css';

export interface AdminSummaryBarProps {
  currentUser: string;
  lang: Language;
}

export function AdminSummaryBar({ currentUser, lang }: AdminSummaryBarProps) {
  const isEn = lang === 'en';
  return (
    <section className="bento-wrap" aria-label={isEn ? 'Admin Console Header' : 'Header Panel Admin'}>
      <header className="bento-hero">
        <div className="bento-hero-left">
          <div className="bento-hero-eyebrow">
            <span>{isEn ? 'Administrator' : 'Konsol Admin'}</span>
            <EngineStatusBadge />
            <span className="bento-pill bento-pill-ok">{currentUser}</span>
          </div>
          <h2 className="bento-hero-title">
            {isEn ? 'Users & Reports Management' : 'Manajemen Pengguna & Laporan'}
          </h2>
          <p className="bento-hero-sub">
            {isEn
              ? 'Manage registered accounts, respond to feedback, and monitor backend status.'
              : 'Kelola akun terdaftar, balas laporan bug/saran pengguna, dan pantau status backend Rust/Cloud.'}
          </p>
        </div>
      </header>
    </section>
  );
}
