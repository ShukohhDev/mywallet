import { useState } from 'react';
import type { AppState, Language } from '../../types/finance';
import type { NotifyFn, UpdateStateFn } from '../../types/ui';
import {
  INCOME_SOURCES,
  SAVINGS_CATEGORY,
  primaryGoal,
  isSavingsOrEmergencyCategory,
  END_SAVINGS_WALLET_ID,
} from '../../lib/state';
import { formatIDR, todayISO } from '../../lib/money';
import { uid } from '../../lib/id';
import { deleteReceipt, saveReceipt } from '../../lib/receipts';
import { applyDestination, parseDestination } from '../../lib/destination';
import { isPocketCategory } from '../../lib/allocation';
import { translate } from '../../lib/i18n';
import { MoneyInput } from './ui/MoneyInput';

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

export interface QuickEntryProps {
  mode: 'expense' | 'income';
  state: AppState;
  update: UpdateStateFn;
  notify?: NotifyFn;
  onClose?: () => void;
  lang?: Language;
}

export function QuickEntry({ mode = 'expense', state, update, notify, onClose, lang = 'id' }: QuickEntryProps) {
  const isEn = lang === 'en';
  const allocatedCategories =
    state.allocationMode === 'manual'
      ? state.categories.filter((c) => isPocketCategory(c))
      : state.categories.filter((c) => c.ratio > 0 && !c.off);

  const [date, setDate] = useState(todayISO());
  const [categoryId, setCategoryId] = useState(allocatedCategories[0]?.id ?? state.categories[0]?.id ?? 'makan');
  const [source, setSource] = useState<string>(INCOME_SOURCES[0]);
  const [destKey, setDestKey] = useState('jajan');
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState(0);
  const [walletId, setWalletId] = useState('');
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState('');

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (amount <= 0) return;

    if (mode === 'expense') {
      if (!walletId) {
        notify?.(translate('expenses.walletRequired', lang), { error: true });
        return;
      }
      const isSavings = isSavingsOrEmergencyCategory(categoryId, state.categories);
      const expense = {
        id: uid('exp'),
        date,
        categoryId,
        note: note.trim(),
        amount,
        goalId: categoryId === SAVINGS_CATEGORY ? primaryGoal(state.goals)?.id : undefined,
        receiptId: receiptId ?? undefined,
        walletId: walletId || undefined,
      };
      update((s) => ({
        ...s,
        endSavings: isSavings ? Math.max(0, s.endSavings - amount) : s.endSavings,
        wallets: walletId
          ? s.wallets.map((w) =>
              w.id === walletId ? { ...w, balance: Math.max(0, w.balance - amount) } : w,
            )
          : s.wallets,
        expenses: [expense, ...s.expenses],
      }));
      notify?.(isEn ? 'Expense recorded' : 'Pengeluaran dicatat');
      setReceiptId(null);
      setWalletId('');
    } else {
      const destination = parseDestination(destKey);
      const income = { id: uid('inc'), date, source, amount, destination };
      update((s) => {
        const afterDest = applyDestination(s, destination, amount);
        return { ...afterDest, incomes: [income, ...afterDest.incomes] };
      });
      notify?.(isEn ? 'Income recorded' : 'Pemasukan dicatat');
    }

    setAmount(0);
    setNote('');
  }

  return (
    <>
      <div className="quick-backdrop" id="quick-backdrop" aria-hidden="true" onClick={() => onClose?.()} />
      <section
        className="card quick-form quick-pop"
        role="dialog"
        aria-modal="true"
        aria-label={
          mode === 'expense'
            ? isEn ? 'Log Expense' : 'Catat Pengeluaran'
            : isEn ? 'Log Income' : 'Catat Pemasukan'
        }
      >
        <header className="card-head quick-card-head">
          <div className="quick-head-title">
            <span className={`quick-head-badge ${mode}`}>{mode === 'expense' ? '−' : '+'}</span>
            <h2>
              {mode === 'expense'
                ? isEn ? 'Log Expense' : 'Catat Pengeluaran'
                : isEn ? 'Log Income' : 'Catat Pemasukan'}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm window-close quick-close-btn"
            id="btn-close-quick"
            aria-label={isEn ? 'Close quick entry' : 'Tutup form catat cepat'}
            title={isEn ? 'Close' : 'Tutup'}
            onClick={() => onClose?.()}
          >
            <CloseIcon />
          </button>
        </header>

        <form className="form-grid" id="quick-form-el" onSubmit={submit}>
          <div className="field">
            <label htmlFor="qk-date">{isEn ? 'Date' : 'Tanggal'}</label>
            <input
              id="qk-date"
              className="input"
              type="date"
              value={date}
              required
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          {mode === 'expense' ? (
            <>
              <div className="field">
                <label htmlFor="qk-cat">{isEn ? 'Category' : 'Kategori'}</label>
                <select
                  id="qk-cat"
                  className="input"
                  title={isEn ? 'Select Category' : 'Pilih Kategori'}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {allocatedCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                      {cat.ratio > 0 ? ` (${Math.round(cat.ratio * 100)}%)` : ''}
                    </option>
                  ))}
                </select>
                {isSavingsOrEmergencyCategory(categoryId, state.categories) && (
                  <p className="small" style={{ color: 'var(--primary)', margin: '4px 0 0 0' }}>
                    {isEn
                      ? `Deducts End-of-Period Savings (${formatIDR(state.endSavings)}).`
                      : `Memotong Tabungan Akhir Periode (${formatIDR(state.endSavings)}).`}
                  </p>
                )}
              </div>

              <div className="field">
                <label htmlFor="qk-wallet">{isEn ? 'Spending Option / Wallet' : 'Opsi pengeluaran / Dompet'}</label>
                <select
                  id="qk-wallet"
                  className="input"
                  title={isEn ? 'Select Spending Option' : 'Pilih Opsi Pengeluaran'}
                  value={walletId}
                  onChange={(e) => setWalletId(e.target.value)}
                >
                  <option value="">{translate('expenses.walletNoneOption', lang)}</option>
                  {state.wallets.map((wallet) => (
                    <option key={wallet.id} value={wallet.id}>
                      {wallet.name} ({isEn ? 'Balance:' : 'Saldo:'} {formatIDR(wallet.balance)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="qk-note">{isEn ? 'Description' : 'Untuk apa'}</label>
                <input
                  id="qk-note"
                  className="input"
                  placeholder={isEn ? 'e.g. lunch at cafeteria' : 'mis. nasi goreng di kantin'}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </>
          ) : (
            <>
              <div className="field">
                <label htmlFor="qk-source">{isEn ? 'Source' : 'Sumber'}</label>
                <select
                  id="qk-source"
                  className="input"
                  title={isEn ? 'Select Source' : 'Pilih Sumber'}
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                >
                  {INCOME_SOURCES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="qk-dest">{translate('income.destLabel', lang)}</label>
                <select
                  id="qk-dest"
                  className="input"
                  title={isEn ? 'Select Income Destination' : 'Pilih Tujuan Pemasukan'}
                  value={destKey}
                  onChange={(e) => setDestKey(e.target.value)}
                >
                  <option value="jajan">{isEn ? 'Pocket money budget' : 'Uang jajan'}</option>
                  <option value="pot">{isEn ? 'Savings Wallet' : 'Saku Tabungan'}</option>
                  {state.wallets
                    .filter((wallet) => wallet.id !== END_SAVINGS_WALLET_ID)
                    .map((w) => (
                      <option key={w.id} value={`wallet:${w.id}`}>
                        {w.name} ({formatIDR(w.balance)})
                      </option>
                    ))}
                </select>
              </div>
            </>
          )}

          <div className="field">
            <label htmlFor="qk-amount">{isEn ? 'Amount' : 'Nominal'}</label>
            <MoneyInput id="qk-amount" value={amount} onValueChange={setAmount} autoFocus />
          </div>

          {mode === 'expense' && (
            <div className="field">
              <label htmlFor="qk-receipt">{isEn ? 'Receipt (optional)' : 'Bukti (opsional)'}</label>
              <input
                id="qk-receipt"
                className="input"
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setReceiptError('');
                  saveReceipt(file)
                    .then((id) => setReceiptId(id))
                    .catch(() =>
                      setReceiptError(isEn ? 'Failed to save receipt.' : 'Gagal menyimpan bukti di browser.'),
                    );
                }}
              />
              {receiptId && (
                <div className="inline-form">
                  <span className="chip">{isEn ? 'Receipt attached' : 'Bukti terlampir'}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    id="btn-del-receipt"
                    onClick={() => {
                      if (receiptId) void deleteReceipt(receiptId);
                      setReceiptId(null);
                    }}
                  >
                    {isEn ? 'Remove' : 'Lepas'}
                  </button>
                </div>
              )}
              {receiptError && <p className="error-msg">{receiptError}</p>}
            </div>
          )}

          <div className="form-actions quick-form-actions">
            <button type="submit" className="btn btn-primary" id="btn-quick-submit">
              {mode === 'expense'
                ? isEn ? 'Record Expense' : 'Catat pengeluaran'
                : isEn ? 'Record Income' : 'Catat pemasukan'}
            </button>
            <button type="button" className="btn btn-ghost" id="btn-cancel-quick" onClick={() => onClose?.()}>
              {isEn ? 'Cancel' : 'Batal'}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
