import { useState, type CSSProperties } from 'react';
import type { AppState, Bill, Debt, Language } from '../../types/finance';
import type { UpdateStateFn } from '../../types/ui';
import { expenseTotalsByDay, intensity, monthGrid } from '../../lib/calendar';
import { formatIDR, formatShortDate, monthLabel, toISO } from '../../lib/money';
import { daysUntilDue, dueLabel, isBillFullyPaidThisMonth, markBillPaid, markDebtPaid } from '../../lib/obligations';

const DAYS_ID = ['Sn', 'Sl', 'Sr', 'Km', 'Jm', 'Sb', 'Mg'];
const DAYS_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

type DueMark =
  | { kind: 'bill'; name: string; paid: boolean; item: Bill }
  | { kind: 'debt'; name: string; paid: boolean; item: Debt };

export function CalendarHeatmap({
  state,
  update,
  lang = 'id',
}: {
  state: AppState;
  update: UpdateStateFn;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const daysHeader = isEn ? DAYS_EN : DAYS_ID;
  const today = new Date();

  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selected, setSelected] = useState<string | null>(null);

  function shift(delta: number) {
    let nextMonth = month + delta;
    let nextYear = year;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    setMonth(nextMonth);
    setYear(nextYear);
    setSelected(null);
  }

  const totals = expenseTotalsByDay(state.expenses, year, month);
  const rows = monthGrid(year, month, totals);
  const max = Math.max(0, ...totals.values());

  const dueMarks = new Map<number, DueMark[]>();
  const push = (day: number, mark: DueMark) => {
    const clamped = Math.min(31, Math.max(1, day));
    dueMarks.set(clamped, [...(dueMarks.get(clamped) ?? []), mark]);
  };
  for (const bill of state.bills) {
    push(bill.dueDay, { kind: 'bill', name: bill.name, paid: isBillFullyPaidThisMonth(bill, today), item: bill });
  }
  for (const debt of state.debts) {
    push(debt.dueDay, { kind: 'debt', name: debt.name, paid: debt.paid >= debt.total, item: debt });
  }

  const totalMonth = [...totals.values()].reduce((sum, value) => sum + value, 0);
  const markText = (mark: DueMark, day: number) =>
    `${mark.name} ${mark.paid ? (isEn ? 'paid' : 'lunas') : dueLabel(daysUntilDue(day, today), lang)}`;

  const dayExpenses = selected ? state.expenses.filter((item) => item.date === selected) : [];
  const selectedDay = selected ? Number(selected.slice(8)) : 0;
  const dayMarks = selected && selectedDay <= 31 ? (dueMarks.get(selectedDay) ?? []) : [];

  return (
    <section className="card">
      <header className="card-head">
        <h2>{isEn ? 'Expense Calendar' : 'Kalender Pengeluaran'}</h2>
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-prev-month"
            aria-label={isEn ? 'Previous month' : 'Bulan sebelumnya'}
            onClick={() => shift(-1)}
          >
            ←
          </button>
          <span className="cal-title">{monthLabel(`${year}-${String(month + 1).padStart(2, '0')}`, lang)}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-next-month"
            aria-label={isEn ? 'Next month' : 'Bulan berikutnya'}
            onClick={() => shift(1)}
          >
            →
          </button>
        </div>
      </header>

      <p className="muted small">
        {isEn
          ? `Total this month ${formatIDR(totalMonth)} · darker means higher spending.`
          : `Total bulan ini ${formatIDR(totalMonth)} · makin gelap makin boros.`}
      </p>

      <div className="cal">
        <div className="cal-head">
          {daysHeader.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        {rows.map((row, rowIdx) => (
          <div key={rowIdx} className="cal-row">
            {row.map((cell, cellIdx) => {
              if (!cell.iso) return <span key={`e-${cellIdx}`} className="cal-cell cal-empty" />;
              const ratio = intensity(cell.total, max);
              const isToday = cell.iso === toISO(today);
              const day = Number(cell.iso.slice(8));
              const marks = day <= 31 ? (dueMarks.get(day) ?? []) : undefined;
              const markNote = marks?.map((mark) => markText(mark, day)).join(' · ');
              const titleText = [
                cell.total > 0
                  ? `${formatShortDate(cell.iso, lang)} · ${formatIDR(cell.total)}`
                  : formatShortDate(cell.iso, lang),
                markNote,
              ]
                .filter(Boolean)
                .join(' · ');

              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={`cal-cell${isToday ? ' cal-today' : ''}${selected === cell.iso ? ' cal-selected' : ''}`}
                  style={{ '--heat': ratio } as CSSProperties}
                  data-iso={cell.iso}
                  title={titleText}
                  onClick={() => setSelected((prev) => (prev === cell.iso ? null : cell.iso))}
                >
                  <span className="cal-day">{day}</span>
                  {cell.total > 0 && <span className="cal-total">{formatIDR(cell.total)}</span>}
                  {marks && marks.length > 0 && (
                    <span className="cal-dots">
                      {marks.map((mark, i) => (
                        <span key={i} className={`cal-dot cal-dot-${mark.kind}${mark.paid ? ' cal-dot-paid' : ''}`} />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <p className="cal-legend muted small">
        <span className="legend-item">
          <span className="cal-dot cal-dot-bill" /> {isEn ? 'Bill' : 'Tagihan'}
        </span>
        <span className="legend-item">
          <span className="cal-dot cal-dot-debt" /> {isEn ? 'Debt' : 'Utang'}
        </span>
        <span className="legend-item">
          <span className="cal-dot cal-dot-bill cal-dot-paid" /> {isEn ? 'Paid this month' : 'Lunas bulan ini'}
        </span>
      </p>

      {selected && (
        <div className="cal-detail">
          <h3 className="section-title">{formatShortDate(selected, lang)}</h3>
          {dayMarks.length > 0 && (
            <ul className="tx-list">
              {dayMarks.map((mark, idx) => (
                <li key={idx} className="tx">
                  <span className={`cal-dot cal-dot-${mark.kind}${mark.paid ? ' cal-dot-paid' : ''}`} />
                  <span className="tx-main">
                    <strong>{mark.name}</strong>
                    <span className="muted small">
                      {mark.kind === 'bill' ? (isEn ? 'Bill' : 'Tagihan') : isEn ? 'Debt' : 'Utang'} ·{' '}
                      {mark.paid ? (isEn ? 'paid' : 'lunas') : dueLabel(daysUntilDue(selectedDay, today), lang)}
                    </span>
                  </span>
                  {!mark.paid && (
                    <span className="tx-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-pay-mark"
                        onClick={() => {
                          if (mark.kind === 'bill') {
                            update((prev) => markBillPaid(prev, mark.item));
                          } else {
                            update((prev) => markDebtPaid(prev, mark.item));
                          }
                        }}
                      >
                        {mark.kind === 'bill'
                          ? isEn ? 'Mark as paid' : 'Tandai lunas'
                          : isEn ? 'Pay installment' : 'Bayar angsuran'}
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {dayExpenses.length === 0 ? (
            <p className="muted small">
              {isEn ? 'No expenses recorded on this date.' : 'Tidak ada pengeluaran di tanggal ini.'}
            </p>
          ) : (
            <ul className="tx-list">
              {dayExpenses.map((item) => {
                const cat = state.categories.find((c) => c.id === item.categoryId);
                return (
                  <li key={item.id} className="tx">
                    <span className="tx-dot" style={{ background: cat?.color || '#868e96' }} />
                    <span className="tx-main">
                      <strong>{item.note || (isEn ? 'Expense' : 'Pengeluaran')}</strong>
                      <span className="muted small">{cat?.name || ''}</span>
                    </span>
                    <span className="tx-amount">−{formatIDR(item.amount)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
