import type { AppState, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import { categoryDeltas, shiftMonthKey, summarizeMonth } from '../../lib/compare';
import { formatIDR, monthKey, monthLabel, toISO } from '../../lib/money';
import { DeltaDownIcon, DeltaUpIcon } from './icons';

function DeltaBadge({ value, isEn }: { value: number | null; isEn: boolean }) {
  if (value === null) return <span className="delta">{isEn ? 'new' : 'baru'}</span>;
  if (value === 0) return <span className="delta delta-flat">0%</span>;
  return (
    <span className={`delta ${value > 0 ? 'delta-up' : 'delta-down'}`}>
      {value > 0 ? <DeltaUpIcon /> : <DeltaDownIcon />}
      <span>{Math.abs(value)}%</span>
    </span>
  );
}

export function MonthCompare({
  state,
  derived,
  lang = 'id',
}: {
  state: AppState;
  derived: DerivedState;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const currentKey = monthKey(toISO(new Date()));
  const previousKey = shiftMonthKey(currentKey, -1);

  const current = summarizeMonth(derived.allIncomes, state.expenses, currentKey);
  const previous = summarizeMonth(derived.allIncomes, state.expenses, previousKey);
  const deltas = categoryDeltas(state.expenses, state.categories, currentKey, previousKey);

  const pct = (now: number, before: number) =>
    before > 0 ? Math.round(((now - before) / before) * 100) : now > 0 ? null : 0;

  return (
    <section className="card month-compare-card">
      <header className="card-head">
        <h2>{isEn ? 'This Month vs Last Month' : 'Bulan Ini vs Bulan Lalu'}</h2>
        <span className="muted small">{monthLabel(currentKey)}</span>
      </header>

      <div className="compare-grid">
        <div className="compare">
          <span className="muted small">{isEn ? 'Income' : 'Pemasukan'}</span>
          <strong>{formatIDR(current.income)}</strong>
          <DeltaBadge value={pct(current.income, previous.income)} isEn={isEn} />
        </div>
        <div className="compare">
          <span className="muted small">{isEn ? 'Expenses' : 'Pengeluaran'}</span>
          <strong>{formatIDR(current.expense)}</strong>
          <DeltaBadge value={pct(current.expense, previous.expense)} isEn={isEn} />
        </div>
        <div className="compare">
          <span className="muted small">
            {isEn ? 'Net (income − expenses)' : 'Sisa (pemasukan − pengeluaran)'}
          </span>
          <strong className={current.net < 0 ? 'text-danger' : ''}>{formatIDR(current.net)}</strong>
          <DeltaBadge value={pct(current.net, previous.net)} isEn={isEn} />
        </div>
      </div>

      <h3 className="section-title" style={{ marginTop: 16 }}>
        {isEn ? 'By category' : 'Per kategori'}
      </h3>
      <ul className="delta-list">
        {deltas.length === 0 ? (
          <li className="empty">{isEn ? 'No comparison data yet.' : 'Belum ada pembanding.'}</li>
        ) : (
          deltas.map((item) => (
            <li
              key={item.category.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '6px 0',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  className="alloc-dot"
                  style={{ width: 10, height: 10, borderRadius: 999, background: item.category.color }}
                />
                <span className="alloc-name" style={{ fontWeight: 500 }}>
                  {item.category.name}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="muted small">{formatIDR(item.current)}</span>
                <DeltaBadge value={item.changePct} isEn={isEn} />
              </div>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
