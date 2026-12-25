import type { AppState, Language } from '../../types/finance';
import { monthlyObligations } from '../../lib/emergency';
import { upcomingDue, dueLabel } from '../../lib/obligations';
import { formatIDR } from '../../lib/money';
import '../../styles/beranda-modern.css';

export interface KewajibanSummaryBarProps {
  state: AppState;
  lang: Language;
}

export function KewajibanSummaryBar({ state, lang }: KewajibanSummaryBarProps) {
  const isEn = lang === 'en';
  const monthly = monthlyObligations(state);
  const due = upcomingDue(state);
  const remainingDebt = state.debts.reduce((sum, d) => sum + Math.max(0, d.total - d.paid), 0);

  return (
    <section className="bento-wrap" aria-label={isEn ? 'Obligations Summary' : 'Ringkasan Kewajiban'}>
      <header className="bento-hero">
        <div className="bento-hero-left">
          <div className="bento-hero-eyebrow">
            <span>{isEn ? 'Bills & Debts' : 'Tagihan & Cicilan'}</span>
            {due && (
              <span className={`bento-pill bento-pill-${due.days <= 1 ? 'danger' : 'warn'}`}>
                {due.name} · {dueLabel(due.days, lang)}
              </span>
            )}
          </div>
          <h2 className="bento-hero-title">
            {isEn ? 'Fixed Obligations' : 'Kewajiban Rutin'}
          </h2>
          <p className="bento-hero-sub">
            {isEn
              ? 'Monitor recurring bills and remaining debt installments before due dates.'
              : 'Pantau tagihan bulanan dan sisa cicilan supaya tidak telat jatuh tempo.'}
          </p>
        </div>
      </header>

      <div className="bento-grid-2">
        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Monthly Fixed Cost' : 'Total Wajib per Bulan'}</p>
            <span className="bento-pill bento-pill-warn">
              {state.bills.length} {isEn ? 'bills' : 'tagihan'}
            </span>
          </div>
          <p className="bento-kpi">{formatIDR(monthly.total)}</p>
          <div className="bento-meta-row">
            <span>{isEn ? 'Bills:' : 'Tagihan:'} {formatIDR(monthly.bills)}</span>
            <span>{isEn ? 'Debts:' : 'Cicilan:'} {formatIDR(monthly.debts)}</span>
          </div>
        </article>

        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Remaining Debt Balance' : 'Sisa Total Utang'}</p>
            <span className={`bento-pill bento-pill-${remainingDebt > 0 ? 'danger' : 'ok'}`}>
              {state.debts.filter((d) => d.paid < d.total).length} {isEn ? 'active' : 'aktif'}
            </span>
          </div>
          <p className="bento-kpi">{formatIDR(remainingDebt)}</p>
          <div className="bento-meta-row">
            <span>
              {due
                ? `${isEn ? 'Next due:' : 'Terdekat:'} ${formatIDR(due.amount)}`
                : isEn
                  ? 'No urgent due dates'
                  : 'Belum ada jatuh tempo dekat'}
            </span>
          </div>
        </article>
      </div>
    </section>
  );
}
