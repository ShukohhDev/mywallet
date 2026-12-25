import { useState } from 'react';
import type { AppState, Bill, Debt, Language } from '../../types/finance';
import type { NotifyFn, UpdateStateFn } from '../../types/ui';
import { formatIDR } from '../../lib/money';
import {
  billPaidThisMonth,
  billRemainingThisMonth,
  daysUntilDue,
  dueDateLabel,
  dueLabel,
  isBillFullyPaidThisMonth,
  markBillPaid,
  markDebtPaid,
  nowDate,
} from '../../lib/obligations';
import { uid } from '../../lib/id';
import { buildICS } from '../../lib/ics';
import { END_SAVINGS_WALLET_ID } from '../../lib/state';
import { MiniCalendar } from './ui/MiniCalendar';
import { MoneyInput } from './ui/MoneyInput';
import { ProgressBar } from './ui/ProgressBar';

function getSourceBalance(state: AppState, source: string): number {
  if (source === 'pot') return state.endSavings;
  if (source.startsWith('wallet:')) {
    const targetId = source.slice(7);
    return state.wallets.find((w) => w.id === targetId)?.balance ?? 0;
  }
  return Infinity;
}

function getSourceName(state: AppState, source: string): string {
  if (source === 'pot') return 'Saku Tabungan';
  if (source.startsWith('wallet:')) {
    const targetId = source.slice(7);
    return state.wallets.find((w) => w.id === targetId)?.name ?? 'Dompet';
  }
  return '';
}

export interface ObligationsPanelProps {
  state: AppState;
  update: UpdateStateFn;
  notify?: NotifyFn;
  lang?: Language;
}

export function ObligationsPanel({ state, update, notify, lang = 'id' }: ObligationsPanelProps) {
  const isEn = lang === 'en';
  const now = nowDate();

  const [billName, setBillName] = useState('');
  const [billAmount, setBillAmount] = useState(0);
  const [billDay, setBillDay] = useState(1);
  const [payingBillId, setPayingBillId] = useState<string | null>(null);
  const [payNominal, setPayNominal] = useState(0);
  const [paySource, setPaySource] = useState('none');

  const [debtName, setDebtName] = useState('');
  const [debtTotal, setDebtTotal] = useState(0);
  const [debtInstallment, setDebtInstallment] = useState(0);
  const [debtDay, setDebtDay] = useState(1);
  const [payingDebtId, setPayingDebtId] = useState<string | null>(null);
  const [debtPayNominal, setDebtPayNominal] = useState(0);
  const [debtPaySource, setDebtPaySource] = useState('none');

  const [obView, setObView] = useState<'all' | 'bills' | 'debts'>('all');

  function exportIcs() {
    try {
      const url = URL.createObjectURL(new Blob([buildICS(state)], { type: 'text/calendar;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'kewajiban.ics';
      link.click();
      URL.revokeObjectURL(url);
      notify?.(isEn ? 'Obligations calendar downloaded (.ics).' : 'Kalender kewajiban diunduh (.ics).');
    } catch {
      notify?.(isEn ? 'Failed to create .ics file.' : 'Gagal membuat file .ics.', { error: true });
    }
  }

  function addBill(e: React.FormEvent) {
    e.preventDefault();
    const name = billName.trim();
    if (!name || billAmount <= 0) return;
    update((s) => ({
      ...s,
      bills: [...s.bills, { id: uid('bill'), name, amount: billAmount, dueDay: billDay }],
    }));
    setBillName('');
    setBillAmount(0);
    setBillDay(1);
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      void Notification.requestPermission();
    }
  }

  function confirmPayBill(bill: Bill) {
    if (payNominal <= 0) return;
    const remaining = billRemainingThisMonth(bill, now);
    const actualPay = Math.min(payNominal, remaining);
    const sourceKey = paySource === 'none' ? undefined : paySource;
    update((prev) => markBillPaid(prev, bill, actualPay, now, sourceKey));
    const nextRemaining = remaining - actualPay;
    const sourceLabel = sourceKey ? ` via ${getSourceName(state, sourceKey)}` : '';
    notify?.(
      nextRemaining <= 0
        ? isEn
          ? `Bill ${bill.name} paid in full this month (${formatIDR(actualPay)}${sourceLabel}).`
          : `Tagihan ${bill.name} lunas bulan ini (${formatIDR(actualPay)}${sourceLabel}).`
        : isEn
        ? `Payment for ${bill.name} recorded (${formatIDR(actualPay)}${sourceLabel}). Remaining bill: ${formatIDR(nextRemaining)}.`
        : `Pembayaran ${bill.name} berhasil dicatat (${formatIDR(actualPay)}${sourceLabel}). Sisa tagihan: ${formatIDR(nextRemaining)}.`,
    );
    setPayingBillId(null);
    setPayNominal(0);
    setPaySource('none');
  }

  function removeBill(id: string) {
    if (payingBillId === id) {
      setPayingBillId(null);
      setPayNominal(0);
      setPaySource('none');
    }
    const index = state.bills.findIndex((item) => item.id === id);
    const target = state.bills[index];
    if (!target) return;
    update((prev) => ({ ...prev, bills: prev.bills.filter((item) => item.id !== id) }));
    notify?.(isEn ? 'Bill deleted.' : 'Tagihan dihapus.', {
      undo: () =>
        update((prev) => {
          const nextBills = [...prev.bills];
          nextBills.splice(Math.min(index, nextBills.length), 0, target);
          return { ...prev, bills: nextBills };
        }),
    });
  }

  function addDebt(e: React.FormEvent) {
    e.preventDefault();
    const name = debtName.trim();
    if (!name || debtTotal <= 0 || debtInstallment <= 0) return;
    update((s) => ({
      ...s,
      debts: [
        ...s.debts,
        { id: uid('debt'), name, total: debtTotal, paid: 0, installment: debtInstallment, dueDay: debtDay },
      ],
    }));
    setDebtName('');
    setDebtTotal(0);
    setDebtInstallment(0);
    setDebtDay(1);
  }

  function confirmPayDebt(debt: Debt) {
    if (debtPayNominal <= 0) return;
    const remaining = Math.max(0, debt.total - debt.paid);
    const actualPay = Math.min(debtPayNominal, remaining);
    const sourceKey = debtPaySource === 'none' ? undefined : debtPaySource;
    update((prev) => markDebtPaid(prev, debt, actualPay, sourceKey));
    const nextRemaining = remaining - actualPay;
    const sourceLabel = sourceKey ? ` via ${getSourceName(state, sourceKey)}` : '';
    notify?.(
      nextRemaining <= 0
        ? isEn
          ? `Debt ${debt.name} paid off completely (${formatIDR(actualPay)}${sourceLabel}).`
          : `Utang ${debt.name} berhasil dilunasi (${formatIDR(actualPay)}${sourceLabel}).`
        : isEn
        ? `Installment for ${debt.name} recorded (${formatIDR(actualPay)}${sourceLabel}). Remaining debt: ${formatIDR(nextRemaining)}.`
        : `Pembayaran angsuran ${debt.name} berhasil dicatat (${formatIDR(actualPay)}${sourceLabel}). Sisa utang: ${formatIDR(nextRemaining)}.`,
    );
    setPayingDebtId(null);
    setDebtPayNominal(0);
    setDebtPaySource('none');
  }

  function removeDebt(id: string) {
    if (payingDebtId === id) {
      setPayingDebtId(null);
      setDebtPayNominal(0);
      setDebtPaySource('none');
    }
    const index = state.debts.findIndex((item) => item.id === id);
    const target = state.debts[index];
    if (!target) return;
    update((prev) => ({ ...prev, debts: prev.debts.filter((item) => item.id !== id) }));
    notify?.(isEn ? 'Debt deleted.' : 'Utang dihapus.', {
      undo: () =>
        update((prev) => {
          const nextDebts = [...prev.debts];
          nextDebts.splice(Math.min(index, nextDebts.length), 0, target);
          return { ...prev, debts: nextDebts };
        }),
    });
  }

  return (
    <div className="obligations-wrapper">
      <section className="card obligations-top-card">
        <header className="card-head">
          <div>
            <h2>{isEn ? 'Obligations' : 'Kewajiban'}</h2>
            <p className="muted small" style={{ margin: '4px 0 0 0' }}>
              {isEn
                ? 'track bills & debts so you never miss a due date'
                : 'pantau tagihan & cicilan biar gak kelupaan'}
            </p>
          </div>
          <div className="report-actions no-print">
            <button type="button" className="btn btn-ghost btn-sm btn-export-ics" onClick={exportIcs}>
              {isEn ? 'Export .ics' : 'Ekspor .ics'}
            </button>
          </div>
        </header>
      </section>

      <div
        className="catat-mobile-switch"
        role="tablist"
        aria-label={isEn ? 'Obligation view options' : 'Pilihan tampilan kewajiban'}
      >
        {(['all', 'bills', 'debts'] as const).map((view) => (
          <button
            key={view}
            type="button"
            role="tab"
            aria-selected={obView === view}
            className={`catat-switch-btn${obView === view ? ' active' : ''}`}
            onClick={() => setObView(view)}
          >
            {view === 'all'
              ? isEn ? 'All' : 'Semua'
              : view === 'bills'
              ? isEn ? 'Recurring Bills' : 'Tagihan Rutin'
              : isEn ? 'Active Debts' : 'Utang Berjalan'}
          </button>
        ))}
      </div>

      <div className={`obligations-split-grid show-${obView}`}>
        <section className="card ob-column ob-col-bills">
          <header className="card-head">
            <div>
              <h3 className="section-title" style={{ margin: 0 }}>
                {isEn ? 'Recurring Bills' : 'Tagihan rutin'}
              </h3>
              <span className="muted small">
                {state.bills.length} {isEn ? (state.bills.length === 1 ? 'bill' : 'bills') : 'tagihan'}
              </span>
            </div>
          </header>
          <div className="goal-list">
            {state.bills.map((bill) => {
              const isPaid = isBillFullyPaidThisMonth(bill, now);
              const paidAmount = billPaidThisMonth(bill, now);
              const remaining = billRemainingThisMonth(bill, now);
              const days = daysUntilDue(bill.dueDay, now);
              const isPayingThis = payingBillId === bill.id;
              const pct = bill.amount > 0 ? Math.min(100, Math.round((paidAmount / bill.amount) * 100)) : 0;

              return (
                <article key={bill.id} className="ob-row" data-id={bill.id}>
                  <div className="ob-main">
                    <strong>{bill.name}</strong>
                    {paidAmount > 0 && remaining > 0 && (
                      <div style={{ margin: '6px 0' }}>
                        <ProgressBar percent={pct} color="var(--accent)" height={6} />
                      </div>
                    )}
                    <span className="muted small">
                      {paidAmount > 0 && remaining > 0
                        ? isEn
                          ? `Paid ${formatIDR(paidAmount)} of ${formatIDR(bill.amount)} · left ${formatIDR(remaining)} · every ${bill.dueDay}th (${dueDateLabel(bill.dueDay, now, 'en')})`
                          : `Terbayar ${formatIDR(paidAmount)} dari ${formatIDR(bill.amount)} · sisa ${formatIDR(remaining)} · tiap tgl ${bill.dueDay} (${dueDateLabel(bill.dueDay, now, 'id')})`
                        : isEn
                        ? `${formatIDR(bill.amount)} · every ${bill.dueDay}th (${dueDateLabel(bill.dueDay, now, 'en')})`
                        : `${formatIDR(bill.amount)} · tiap tgl ${bill.dueDay} (${dueDateLabel(bill.dueDay, now, 'id')})`}
                    </span>
                  </div>
                  <span
                    className={`ob-badge ${
                      isPaid ? 'ob-badge-ok' : paidAmount > 0 ? 'ob-badge-warn' : days <= 3 ? 'ob-badge-due' : ''
                    }`}
                  >
                    {isPaid
                      ? isEn ? 'Paid this month' : 'Lunas bulan ini'
                      : paidAmount > 0
                      ? isEn ? `Left ${formatIDR(remaining)}` : `Sisa ${formatIDR(remaining)}`
                      : dueLabel(days, isEn ? 'en' : 'id')}
                  </span>
                  <div className="ob-actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-pay-bill"
                      disabled={isPaid}
                      onClick={() => {
                        if (isPayingThis) {
                          setPayingBillId(null);
                          setPayNominal(0);
                          setPaySource('none');
                        } else {
                          setPayingBillId(bill.id);
                          setPayNominal(remaining);
                          setPaySource('none');
                        }
                      }}
                    >
                      {isPayingThis ? (isEn ? 'Cancel' : 'Batal') : isEn ? 'Pay' : 'Bayar'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-danger btn-delete-bill"
                      onClick={() => removeBill(bill.id)}
                    >
                      {isEn ? 'Delete' : 'Hapus'}
                    </button>
                  </div>

                  {isPayingThis && (
                    <div className="ob-pay-drawer">
                      <div className="ob-pay-info">
                        <span className="small">
                          {isEn ? 'Remaining bill:' : 'Sisa tagihan:'} <strong>{formatIDR(remaining)}</strong>
                        </span>
                        <span className="muted small">
                          {isEn
                            ? 'Select wallet and enter amount to pay'
                            : 'Pilih dompet dan masukin nominal yang mau dibayar'}
                        </span>
                      </div>
                      <div className="ob-pay-input-row">
                        <div className="field ob-pay-field">
                          <label htmlFor={`pay-amount-${bill.id}`}>
                            {isEn ? 'Payment amount (Rp)' : 'Nominal bayar (Rp)'}
                          </label>
                          <MoneyInput
                            id={`pay-amount-${bill.id}`}
                            className="input-bill-pay-nominal"
                            value={payNominal}
                            onValueChange={setPayNominal}
                          />
                        </div>
                        <div className="field ob-pay-field">
                          <label htmlFor={`pay-source-${bill.id}`}>
                            {isEn ? 'Payment source' : 'Sumber pembayaran'}
                          </label>
                          <select
                            id={`pay-source-${bill.id}`}
                            className="input select-pay-source"
                            value={paySource}
                            onChange={(e) => setPaySource(e.target.value)}
                          >
                            <option value="none">
                              {isEn
                                ? 'No wallet deduction (log expense only)'
                                : 'Tanpa potong dompet (catat pengeluaran saja)'}
                            </option>
                            <option value="pot">
                              {isEn
                                ? `Savings Pocket (balance: ${formatIDR(state.endSavings)})`
                                : `Saku Tabungan (saldo: ${formatIDR(state.endSavings)})`}
                            </option>
                            {state.wallets
                              .filter((w) => w.id !== END_SAVINGS_WALLET_ID)
                              .map((w) => (
                                <option key={w.id} value={`wallet:${w.id}`}>
                                  {w.name} ({isEn ? 'balance:' : 'saldo:'} {formatIDR(w.balance)})
                                </option>
                              ))}
                          </select>
                        </div>
                        <div className="ob-pay-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-confirm-pay"
                            disabled={
                              payNominal <= 0 ||
                              payNominal > remaining ||
                              (paySource !== 'none' && payNominal > getSourceBalance(state, paySource))
                            }
                            onClick={() => confirmPayBill(bill)}
                          >
                            {isEn ? 'Confirm Payment' : 'Konfirmasi Bayar'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm btn-cancel-pay"
                            onClick={() => {
                              setPayingBillId(null);
                              setPayNominal(0);
                              setPaySource('none');
                            }}
                          >
                            {isEn ? 'Cancel' : 'Batal'}
                          </button>
                        </div>
                      </div>
                      <div className="ob-pay-chips">
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs btn-pay-full-bill"
                          onClick={() => setPayNominal(remaining)}
                        >
                          {isEn
                            ? `Pay in full (${formatIDR(remaining)})`
                            : `Bayar lunas (${formatIDR(remaining)})`}
                        </button>
                        {remaining >= 50_000 && Math.round(remaining / 2) !== remaining && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs btn-pay-half-bill"
                            onClick={() => setPayNominal(Math.round(remaining / 2))}
                          >
                            {isEn
                              ? `Pay 50% (${formatIDR(Math.round(remaining / 2))})`
                              : `Cicil 50% (${formatIDR(Math.round(remaining / 2))})`}
                          </button>
                        )}
                      </div>
                      {payNominal > remaining && (
                        <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>
                          {isEn
                            ? `Amount exceeds remaining bill (${formatIDR(remaining)}).`
                            : `Nominal melebihi sisa tagihan (${formatIDR(remaining)}).`}
                        </p>
                      )}
                      {paySource !== 'none' && payNominal > getSourceBalance(state, paySource) && (
                        <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>
                          {isEn
                            ? `${getSourceName(state, paySource)} balance is insufficient (available: ${formatIDR(getSourceBalance(state, paySource))}).`
                            : `Saldo ${getSourceName(state, paySource)} tidak mencukupi (tersedia: ${formatIDR(getSourceBalance(state, paySource))}).`}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            {state.bills.length === 0 && (
              <p className="muted small">
                {isEn
                  ? 'No recurring bills yet. Record your electricity, internet, or rent below.'
                  : 'Belum ada tagihan nih. Yuk catat listrik, wifi, atau kosan kamu di bawah.'}
              </p>
            )}
          </div>

          <form className="ob-form ob-bill-form" onSubmit={addBill}>
            <div className="field">
              <label htmlFor="bill-name">{isEn ? 'Bill name' : 'Nama tagihan'}</label>
              <input
                id="bill-name"
                className="input input-bill-name"
                value={billName}
                placeholder={isEn ? 'Electricity, internet, rent…' : 'Listrik, internet, sewa…'}
                onChange={(e) => setBillName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="bill-amount">{isEn ? 'Amount (Rp)' : 'Nominal (Rp)'}</label>
              <MoneyInput id="bill-amount" className="input-bill-amount" value={billAmount} onValueChange={setBillAmount} />
            </div>
            <MiniCalendar id="bill-due" value={billDay} onChange={setBillDay} lang={lang} />
            <button type="submit" className="btn btn-add-bill" disabled={!billName.trim() || billAmount <= 0}>
              {isEn ? '+ Add bill' : '+ Tambah tagihan'}
            </button>
          </form>
        </section>

        <section className="card ob-column ob-col-debts">
          <header className="card-head">
            <div>
              <h3 className="section-title" style={{ margin: 0 }}>
                {isEn ? 'Active debts' : 'Utang berjalan'}
              </h3>
              <span className="muted small">
                {state.debts.length} {isEn ? (state.debts.length === 1 ? 'debt' : 'debts') : 'utang'}
              </span>
            </div>
          </header>
          <div className="goal-list">
            {state.debts.map((debt) => {
              const remaining = Math.max(0, debt.total - debt.paid);
              const lunas = remaining <= 0;
              const days = daysUntilDue(debt.dueDay, now);
              const isPayingThisDebt = payingDebtId === debt.id;
              const debtSourceBal = getSourceBalance(state, debtPaySource);
              const isDebtInsufficient = debtPaySource !== 'none' && debtPayNominal > debtSourceBal;
              const pct = debt.total > 0 ? Math.min(100, Math.round((debt.paid / debt.total) * 100)) : 0;

              return (
                <article key={debt.id} className="ob-row" data-id={debt.id}>
                  <div className="ob-main">
                    <strong>{debt.name}</strong>
                    {debt.paid > 0 && debt.total > 0 && (
                      <div style={{ margin: '6px 0' }}>
                        <ProgressBar percent={pct} color="var(--accent)" height={6} />
                      </div>
                    )}
                    <span className="muted small">
                      {isEn
                        ? `Paid ${formatIDR(debt.paid)} of ${formatIDR(debt.total)} · left ${formatIDR(remaining)} · installment ${formatIDR(debt.installment)} every ${debt.dueDay}th`
                        : `Terbayar ${formatIDR(debt.paid)} dari ${formatIDR(debt.total)} · sisa ${formatIDR(remaining)} · angsuran ${formatIDR(debt.installment)} tiap tgl ${debt.dueDay}`}
                    </span>
                  </div>
                  <span className={`ob-badge ${lunas ? 'ob-badge-ok' : days <= 3 ? 'ob-badge-due' : ''}`}>
                    {lunas ? (isEn ? 'Paid off' : 'Lunas') : dueLabel(days, isEn ? 'en' : 'id')}
                  </span>
                  <div className="ob-actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-pay-debt"
                      disabled={lunas}
                      onClick={() => {
                        if (isPayingThisDebt) {
                          setPayingDebtId(null);
                          setDebtPayNominal(0);
                          setDebtPaySource('none');
                        } else {
                          setPayingDebtId(debt.id);
                          setDebtPayNominal(Math.min(debt.installment, remaining));
                          setDebtPaySource('none');
                        }
                      }}
                    >
                      {isPayingThisDebt ? (isEn ? 'Cancel' : 'Batal') : isEn ? 'Pay installment' : 'Bayar angsuran'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-danger btn-delete-debt"
                      onClick={() => removeDebt(debt.id)}
                    >
                      {isEn ? 'Delete' : 'Hapus'}
                    </button>
                  </div>

                  {isPayingThisDebt && (
                    <div className="ob-pay-drawer">
                      <div className="ob-pay-info">
                        <span className="small">
                          {isEn ? 'Remaining debt:' : 'Sisa utang:'} <strong>{formatIDR(remaining)}</strong> ·{' '}
                          {isEn ? 'Installment:' : 'Angsuran:'} <strong>{formatIDR(debt.installment)}</strong>
                        </span>
                        <span className="muted small">
                          {isEn
                            ? 'Select wallet and enter amount to pay'
                            : 'Pilih dompet dan masukin nominal yang mau dibayar'}
                        </span>
                      </div>
                      <div className="ob-pay-input-row">
                        <div className="field ob-pay-field">
                          <label htmlFor={`debt-amount-${debt.id}`}>
                            {isEn ? 'Payment amount (Rp)' : 'Nominal bayar (Rp)'}
                          </label>
                          <MoneyInput
                            id={`debt-amount-${debt.id}`}
                            className="input-debt-pay-nominal"
                            value={debtPayNominal}
                            onValueChange={setDebtPayNominal}
                          />
                        </div>
                        <div className="field ob-pay-field">
                          <label htmlFor={`debt-source-${debt.id}`}>
                            {isEn ? 'Payment source' : 'Sumber pembayaran'}
                          </label>
                          <select
                            id={`debt-source-${debt.id}`}
                            className="input select-debt-source"
                            value={debtPaySource}
                            onChange={(e) => setDebtPaySource(e.target.value)}
                          >
                            <option value="none">
                              {isEn
                                ? 'No wallet deduction (log expense only)'
                                : 'Tanpa potong dompet (catat pengeluaran saja)'}
                            </option>
                            <option value="pot">
                              {isEn
                                ? `Savings Pocket (balance: ${formatIDR(state.endSavings)})`
                                : `Saku Tabungan (saldo: ${formatIDR(state.endSavings)})`}
                            </option>
                            {state.wallets
                              .filter((w) => w.id !== END_SAVINGS_WALLET_ID)
                              .map((w) => (
                                <option key={w.id} value={`wallet:${w.id}`}>
                                  {w.name} ({isEn ? 'balance:' : 'saldo:'} {formatIDR(w.balance)})
                                </option>
                              ))}
                          </select>
                        </div>
                        <div className="ob-pay-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-confirm-pay-debt"
                            disabled={debtPayNominal <= 0 || debtPayNominal > remaining || isDebtInsufficient}
                            onClick={() => confirmPayDebt(debt)}
                          >
                            {isEn ? 'Confirm Payment' : 'Konfirmasi Bayar'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm btn-cancel-pay-debt"
                            onClick={() => {
                              setPayingDebtId(null);
                              setDebtPayNominal(0);
                              setDebtPaySource('none');
                            }}
                          >
                            {isEn ? 'Cancel' : 'Batal'}
                          </button>
                        </div>
                      </div>
                      <div className="ob-pay-chips">
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs btn-pay-inst-debt"
                          onClick={() => setDebtPayNominal(Math.min(debt.installment, remaining))}
                        >
                          {isEn
                            ? `Installment amount (${formatIDR(Math.min(debt.installment, remaining))})`
                            : `Sesuai angsuran (${formatIDR(Math.min(debt.installment, remaining))})`}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs btn-pay-full-debt"
                          onClick={() => setDebtPayNominal(remaining)}
                        >
                          {isEn
                            ? `Pay in full (${formatIDR(remaining)})`
                            : `Bayar lunas (${formatIDR(remaining)})`}
                        </button>
                      </div>
                      {debtPayNominal > remaining && (
                        <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>
                          {isEn
                            ? `Amount exceeds remaining debt (${formatIDR(remaining)}).`
                            : `Nominal melebihi sisa utang (${formatIDR(remaining)}).`}
                        </p>
                      )}
                      {isDebtInsufficient && (
                        <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>
                          {isEn
                            ? `${getSourceName(state, debtPaySource)} balance is insufficient (available: ${formatIDR(debtSourceBal)}).`
                            : `Saldo ${getSourceName(state, debtPaySource)} tidak mencukupi (tersedia: ${formatIDR(debtSourceBal)}).`}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            {state.debts.length === 0 && (
              <p className="muted small">
                {isEn
                  ? 'No debt recorded. Track your installments or loans below to stay ahead.'
                  : 'Belum ada catatan utang. Catat cicilan, pinjaman, atau paylater kamu di bawah biar tenang.'}
              </p>
            )}
          </div>

          <form className="ob-form ob-debt-form" onSubmit={addDebt}>
            <div className="field">
              <label htmlFor="debt-name">{isEn ? 'Debt name' : 'Nama utang'}</label>
              <input
                id="debt-name"
                className="input input-debt-name"
                value={debtName}
                placeholder={isEn ? 'Motorcycle, loan, paylater…' : 'Motor, pinjaman, paylater…'}
                onChange={(e) => setDebtName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="debt-total">{isEn ? 'Total debt (Rp)' : 'Total utang (Rp)'}</label>
              <MoneyInput id="debt-total" className="input-debt-total" value={debtTotal} onValueChange={setDebtTotal} />
            </div>
            <div className="field">
              <label htmlFor="debt-installment">
                {isEn ? 'Monthly installment (Rp)' : 'Angsuran / bulan (Rp)'}
              </label>
              <MoneyInput
                id="debt-installment"
                className="input-debt-installment"
                value={debtInstallment}
                onValueChange={setDebtInstallment}
              />
            </div>
            <MiniCalendar id="debt-due" value={debtDay} onChange={setDebtDay} lang={lang} />
            <button
              type="submit"
              className="btn btn-add-debt"
              disabled={!debtName.trim() || debtTotal <= 0 || debtInstallment <= 0}
            >
              {isEn ? '+ Add debt' : '+ Tambah utang'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
