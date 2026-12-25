import { useState } from 'react';
import type { AppState, Language } from '../../types/finance';
import type { NotifyFn } from '../../types/ui';
import { buildReport } from '../../lib/report';
import { formatIDR, formatShortDate, monthKey, monthLabel, todayISO } from '../../lib/money';

export function ReportCard({
  state,
  notify,
  lang = 'id',
}: {
  state: AppState;
  notify?: NotifyFn;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const [month, setMonth] = useState(() => monthKey(todayISO()));

  const expenses = Array.isArray(state?.expenses) ? state.expenses : [];
  const incomes = Array.isArray(state?.incomes) ? state.incomes : [];
  const categories = Array.isArray(state?.categories) ? state.categories : [];
  const keys = new Set(expenses.map((item) => monthKey(item.date)));
  for (const income of incomes) keys.add(monthKey(income.date));
  keys.add(monthKey(todayISO()));
  const months = [...keys].sort().reverse();

  const report = buildReport(state, month);
  const categoryMap = new Map(categories.map((category) => [category.id, category]));
  const empty = report.noteCount === 0 && report.byGoal.every((item) => item.logged === 0);

  async function copySummary() {
    const lines = [
      `${isEn ? 'Report' : 'Laporan'} ${monthLabel(month)} · Kalkulator Uang Jajan`,
      `${isEn ? 'Allowance' : 'Uang jajan'}: ${formatIDR(report.allowance)}`,
      `${isEn ? 'Other income' : 'Pemasukan lain'}: ${formatIDR(report.manualIncome)}`,
      `${isEn ? 'Expenses' : 'Pengeluaran'}: ${formatIDR(report.expense)} (${report.noteCount} ${isEn ? 'records' : 'catatan'})`,
      `${isEn ? 'Remaining' : 'Sisa'}: ${formatIDR(report.net)}`,
      ...report.byCategory.map(
        ({ category, amount, share }) => `- ${category.name}: ${formatIDR(amount)} (${Math.round(share * 100)}%)`,
      ),
      ...report.topExpenses.map(
        (item) => `- ${item.note || (isEn ? 'Expense' : 'Pengeluaran')}: ${formatIDR(item.amount)}`,
      ),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      notify?.(isEn ? 'Report summary copied' : 'Ringkasan laporan disalin');
    } catch {
      notify?.(isEn ? 'Failed to copy summary' : 'Gagal menyalin ringkasan', { error: true });
    }
  }

  return (
    <section className="card report">
      <header className="card-head">
        <h2>{isEn ? 'Monthly Report' : 'Laporan Bulanan'}</h2>
        <div className="report-actions no-print">
          <select
            className="input select-report-month"
            aria-label={isEn ? 'Report month' : 'Bulan laporan'}
            title={isEn ? 'Select Report Month' : 'Pilih Bulan Laporan'}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          >
            {months.map((k) => (
              <option key={k} value={k}>
                {monthLabel(k)}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-ghost btn-sm btn-copy-summary" onClick={() => void copySummary()}>
            {isEn ? 'Copy summary' : 'Salin ringkasan'}
          </button>
          <button type="button" className="btn btn-sm btn-print-pdf" onClick={() => window.print()}>
            {isEn ? 'Print / Save PDF' : 'Cetak / Simpan PDF'}
          </button>
        </div>
      </header>

      <div className="report-summary">
        <div className="report-stat">
          <span className="muted small">{isEn ? 'Allowance' : 'Uang jajan'}</span>
          <strong>{formatIDR(report.allowance)}</strong>
        </div>
        <div className="report-stat">
          <span className="muted small">{isEn ? 'Other income' : 'Pemasukan lain'}</span>
          <strong>{formatIDR(report.manualIncome)}</strong>
        </div>
        <div className="report-stat">
          <span className="muted small">
            {isEn ? `Expenses (${report.noteCount} records)` : `Pengeluaran (${report.noteCount} catatan)`}
          </span>
          <strong>{formatIDR(report.expense)}</strong>
        </div>
        <div className="report-stat">
          <span className="muted small">{isEn ? 'Remaining' : 'Sisa'}</span>
          <strong className={report.net < 0 ? 'text-danger' : ''}>{formatIDR(report.net)}</strong>
        </div>
      </div>

      {empty && (
        <p className="muted small">
          {isEn ? `No records in ${monthLabel(month)}.` : `Belum ada catatan di ${monthLabel(month)}.`}
        </p>
      )}

      {report.byCategory.length > 0 && (
        <>
          <h3 className="section-title">{isEn ? 'Expenses by category' : 'Pengeluaran per kategori'}</h3>
          <ul className="alloc-list">
            {report.byCategory.map(({ category, amount, share }) => (
              <li key={category.id}>
                <span className="alloc-dot" style={{ background: category.color }} />
                <span className="alloc-name">{category.name}</span>
                <span className="alloc-pct">{Math.round(share * 100)}%</span>
                <strong className="alloc-value">{formatIDR(amount)}</strong>
              </li>
            ))}
          </ul>
        </>
      )}

      {report.byGoal.length > 0 && (
        <>
          <h3 className="section-title">{isEn ? 'Savings goals' : 'Target tabungan'}</h3>
          <ul className="alloc-list">
            {report.byGoal.map(({ goal, saved, logged, percent }) => (
              <li key={goal.id}>
                <span className="alloc-dot" style={{ background: 'var(--accent)' }} />
                <span className="alloc-name">{goal.name}</span>
                <span className="alloc-pct">{percent}%</span>
                <strong className="alloc-value">
                  {formatIDR(saved)}
                  {logged > 0 && (
                    <span className="muted small">
                      {' '}
                      ({isEn ? `+${formatIDR(logged)} this month` : `+${formatIDR(logged)} bulan ini`})
                    </span>
                  )}
                </strong>
              </li>
            ))}
          </ul>
        </>
      )}

      {report.topExpenses.length > 0 && (
        <>
          <h3 className="section-title">{isEn ? 'Top 5 expenses' : '5 pengeluaran terbesar'}</h3>
          <ul className="tx-list">
            {report.topExpenses.map((item) => {
              const category = categoryMap.get(item.categoryId);
              return (
                <li key={item.id} className="tx">
                  <span className="tx-dot" style={{ background: category?.color ?? '#868e96' }} />
                  <span className="tx-main">
                    <strong>{item.note || category?.name || (isEn ? 'Expense' : 'Pengeluaran')}</strong>
                    <span className="muted small">
                      {formatShortDate(item.date)} ·{' '}
                      {category?.name ?? (isEn ? 'Uncategorized' : 'Tanpa kategori')}
                    </span>
                  </span>
                  <span className="tx-amount">−{formatIDR(item.amount)}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <p className="muted small report-footer">
        {isEn
          ? 'Printed from Kalkulator Uang Jajan · data saved locally in browser · 8% annual compound growth.'
          : 'Dicetak dari Kalkulator Uang Jajan · data tersimpan lokal di browser · bunga majemuk 8% per tahun.'}
      </p>
    </section>
  );
}
