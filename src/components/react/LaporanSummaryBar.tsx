import type { AppState, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import type { NotifyFn } from '../../types/ui';
import { buildReport } from '../../lib/report';
import { formatIDR, monthKey, todayISO } from '../../lib/money';
import { InfographicButton } from './InfographicCard';
import '../../styles/beranda-modern.css';

export interface LaporanSummaryBarProps {
  user?: string;
  state: AppState;
  derived?: DerivedState;
  notify?: NotifyFn;
  lang: Language;
}

export function LaporanSummaryBar({ user, state, derived, notify, lang }: LaporanSummaryBarProps) {
  const isEn = lang === 'en';
  const currentMonth = monthKey(todayISO());
  const report = buildReport(state, currentMonth);
  const tone = report.net >= 0 ? 'ok' : 'danger';

  return (
    <section className="bento-wrap" aria-label={isEn ? 'Reports Summary' : 'Ringkasan Laporan'}>
      <header className="bento-hero">
        <div className="bento-hero-left">
          <div className="bento-hero-eyebrow">
            <span>{isEn ? 'Monthly Report' : 'Laporan Keuangan'}</span>
            <span className={`bento-pill bento-pill-${tone}`}>
              {report.noteCount} {isEn ? 'transactions' : 'transaksi'}
            </span>
          </div>
          <h2 className="bento-hero-title">
            {isEn ? 'Clean Financial Summary' : 'Ringkasan Laporan Bulanan'}
          </h2>
          <p className="bento-hero-sub">
            {isEn
              ? 'Review your income, spending, and net balance — ready to copy or print.'
              : 'Pantau ringkasan pemasukan, pengeluaran, dan selisih bersih bulan ini siap salin atau cetak.'}
          </p>
        </div>
        {derived && (
          <div className="bento-hero-actions">
            <InfographicButton
              user={user || 'user'}
              state={state}
              derived={derived}
              notify={notify}
              lang={lang}
            />
          </div>
        )}
      </header>

      <div className="bento-grid-2">
        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Net Cashflow' : 'Selisih Bersih Bulan Ini'}</p>
            <span className={`bento-pill bento-pill-${tone}`}>
              {report.net >= 0 ? (isEn ? 'Surplus' : 'Surplus') : isEn ? 'Deficit' : 'Defisit'}
            </span>
          </div>
          <p className="bento-kpi">{formatIDR(report.net)}</p>
          <div className="bento-meta-row">
            <span>{isEn ? 'Income:' : 'Masuk:'} {formatIDR(report.income)}</span>
            <span>{isEn ? 'Expense:' : 'Keluar:'} {formatIDR(report.expense)}</span>
          </div>
        </article>

        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Top Category' : 'Kategori Terbesar'}</p>
            <span className="bento-pill bento-pill-ok">
              {report.byCategory[0] ? `${Math.round(report.byCategory[0].share * 100)}%` : '0%'}
            </span>
          </div>
          <p className="bento-kpi" style={{ fontSize: '1.35rem' }}>
            {report.byCategory[0]?.category.name ?? (isEn ? 'No data yet' : 'Belum ada data')}
          </p>
          <div className="bento-meta-row">
            <span>
              {report.byCategory[0] ? formatIDR(report.byCategory[0].amount) : formatIDR(0)}
            </span>
            <span>{report.byGoal.length} {isEn ? 'active goals' : 'target aktif'}</span>
          </div>
        </article>
      </div>
    </section>
  );
}
