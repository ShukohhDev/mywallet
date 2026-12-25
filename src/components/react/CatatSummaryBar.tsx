import type { AppState, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import { formatIDR } from '../../lib/money';
import '../../styles/beranda-modern.css';

export interface CatatSummaryBarProps {
  state: AppState;
  derived: DerivedState;
  lang: Language;
  onQuickExpense: () => void;
  onQuickIncome: () => void;
}

export function CatatSummaryBar({
  state,
  derived,
  lang,
  onQuickExpense,
  onQuickIncome,
}: CatatSummaryBarProps) {
  const isEn = lang === 'en';
  const period = derived.period;
  const periodIncomes = period
    ? state.incomes
        .filter((item) => item.date >= period.startISO && item.date <= period.endISO)
        .reduce((sum, item) => sum + item.amount, 0)
    : state.incomes.reduce((sum, item) => sum + item.amount, 0);
  const net = periodIncomes + state.allowance - derived.spentInPeriod;
  const totalRecords = state.expenses.length + state.incomes.length;

  return (
    <section className="bento-wrap" aria-label={isEn ? 'Record Summary' : 'Ringkasan Pencatatan'}>
      <header className="bento-hero">
        <div className="bento-hero-left">
          <div className="bento-hero-eyebrow">
            <span>{isEn ? 'Transactions' : 'Catatan Transaksi'}</span>
            <span className="bento-pill bento-pill-ok">
              {totalRecords} {isEn ? 'entries' : 'catatan'}
            </span>
          </div>
          <h2 className="bento-hero-title">
            {isEn ? 'Track Income & Expenses' : 'Catat Pemasukan & Pengeluaran'}
          </h2>
          <p className="bento-hero-sub">
            {isEn
              ? 'Keep every daily transaction organized and linked to the right wallet.'
              : 'Catat setiap pemasukan dan belanja harian biar arus kas & saldo dompet selalu akurat.'}
          </p>
        </div>
        <div className="bento-hero-actions">
          <button type="button" className="btn btn-sm btn-quick-expense" onClick={onQuickExpense}>
            {isEn ? '+ Expense' : '+ Pengeluaran'}
          </button>
          <button type="button" className="btn btn-sm btn-primary btn-quick-income" onClick={onQuickIncome}>
            {isEn ? '+ Income' : '+ Pemasukan'}
          </button>
        </div>
      </header>

      <div className="bento-grid-2">
        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Spent This Period' : 'Pengeluaran Periode Ini'}</p>
            <span className="bento-pill bento-pill-danger">
              {state.expenses.length} {isEn ? 'items' : 'catatan'}
            </span>
          </div>
          <p className="bento-kpi">{formatIDR(derived.spentInPeriod)}</p>
          <div className="bento-meta-row">
            <span>{isEn ? 'Budget:' : 'Batas:'} {formatIDR(state.allowance)}</span>
            <span>{isEn ? 'Remaining:' : 'Sisa:'} <strong>{formatIDR(derived.remainingInPeriod)}</strong></span>
          </div>
        </article>

        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Recorded Income' : 'Pemasukan Tambahan'}</p>
            <span className={`bento-pill bento-pill-${net >= 0 ? 'ok' : 'warn'}`}>
              {isEn ? 'Net' : 'Selisih'}: {formatIDR(net)}
            </span>
          </div>
          <p className="bento-kpi">{formatIDR(periodIncomes)}</p>
          <div className="bento-meta-row">
            <span>{state.incomes.length} {isEn ? 'income entries' : 'catatan masuk'}</span>
            <span>{isEn ? 'Active period:' : 'Periode:'} <strong>{derived.modeLabel}</strong></span>
          </div>
        </article>
      </div>
    </section>
  );
}
