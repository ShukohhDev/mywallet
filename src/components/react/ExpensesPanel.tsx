import { useState } from 'react';
import type { AppState, Language } from '../../types/finance';
import type { NotifyFn, UpdateStateFn } from '../../types/ui';
import {
  CATEGORY_COLORS,
  SAVINGS_CATEGORY,
  primaryGoal,
  isSavingsOrEmergencyCategory,
} from '../../lib/state';
import { deleteReceipt, saveReceipt } from '../../lib/receipts';
import { formatIDR, formatShortDate, monthKey, monthLabel, todayISO } from '../../lib/money';
import { isPocketCategory } from '../../lib/allocation';
import { uid } from '../../lib/id';
import { translate } from '../../lib/i18n';
import { MoneyInput } from './ui/MoneyInput';
import { ReceiptView } from './ui/ReceiptView';
import { CloseIcon } from './icons';

const QUICK_ADDS = [5_000, 10_000, 20_000];

export interface ExpensesPanelProps {
  state: AppState;
  update: UpdateStateFn;
  notify?: NotifyFn;
  lang?: Language;
}

export function ExpensesPanel({ state, update, notify, lang = 'id' }: ExpensesPanelProps) {
  const isEn = lang === 'en';

  const firstAllocated =
    state.allocationMode === 'manual'
      ? state.categories.find((c) => isPocketCategory(c))
      : state.categories.find((c) => c.ratio > 0 && !c.off);
  const [date, setDate] = useState(todayISO());
  const [categoryId, setCategoryId] = useState(firstAllocated?.id ?? state.categories[0]?.id ?? 'makan');
  const [customAddedId, setCustomAddedId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState(0);
  const [walletId, setWalletId] = useState('');
  const [goalTarget, setGoalTarget] = useState('auto');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState('');

  const [query, setQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterMonth, setFilterMonth] = useState('all');
  const [timeRange, setTimeRange] = useState<'all' | 'this_month' | 'last_7_days'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'date_asc' | 'amount' | 'amount_asc'>('date');

  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [newCategory, setNewCategory] = useState('');

  const allocatedCategories = (() => {
    const list =
      state.allocationMode === 'manual'
        ? state.categories.filter((c) => isPocketCategory(c))
        : state.categories.filter((c) => c.ratio > 0 && !c.off);
    return list.length > 0 ? list : state.categories;
  })();

  const formCategories = (() => {
    const list = [...allocatedCategories];
    if (editingId && !list.some((c) => c.id === categoryId)) {
      const match = state.categories.find((c) => c.id === categoryId);
      if (match) list.push(match);
    }
    if (customAddedId && !list.some((c) => c.id === customAddedId)) {
      const match = state.categories.find((c) => c.id === customAddedId);
      if (match) list.push(match);
    }
    return list;
  })();

  const filterCategories = (() => {
    const expenseCatIds = new Set(state.expenses.map((item) => item.categoryId));
    return state.categories.filter((cat) =>
      state.allocationMode === 'manual'
        ? isPocketCategory(cat) || expenseCatIds.has(cat.id)
        : (cat.ratio > 0 && !cat.off) || expenseCatIds.has(cat.id),
    );
  })();

  const monthKeys = [...new Set(state.expenses.map((item) => monthKey(item.date)))].sort().reverse();
  const categoryMap = new Map(state.categories.map((cat) => [cat.id, cat]));

  const keyword = query.trim().toLowerCase();
  const thisMonth = monthKey(todayISO());

  const visible = state.expenses
    .filter((item) => {
      if (filterCategory !== 'all' && item.categoryId !== filterCategory) return false;
      if (filterMonth !== 'all' && monthKey(item.date) !== filterMonth) return false;
      if (timeRange === 'this_month' && monthKey(item.date) !== thisMonth) return false;
      if (timeRange === 'last_7_days') {
        const diffDays = Math.floor((Date.now() - new Date(item.date).getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0 || diffDays > 7) return false;
      }
      if (keyword) {
        const catName = categoryMap.get(item.categoryId)?.name ?? '';
        const walletName = item.walletId ? state.wallets.find((w) => w.id === item.walletId)?.name ?? '' : '';
        const haystack = `${item.note} ${catName} ${walletName} ${item.amount} ${formatIDR(item.amount)}`.toLowerCase();
        if (!haystack.includes(keyword)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'amount') return b.amount - a.amount;
      if (sortBy === 'amount_asc') return a.amount - b.amount;
      if (sortBy === 'date_asc') return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
      return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
    });

  const totalVisible = visible.reduce((sum, item) => sum + item.amount, 0);
  const hasActiveFilter = query !== '' || filterCategory !== 'all' || filterMonth !== 'all' || timeRange !== 'all';
  const selectedWallet = state.wallets.find((w) => w.id === walletId);
  const walletRemaining = selectedWallet ? Math.max(0, selectedWallet.balance - amount) : 0;

  function resetForm() {
    setNote('');
    setAmount(0);
    setGoalTarget('auto');
    setWalletId('');
    setEditingId(null);
    setCustomAddedId(null);
    const allocated =
      state.allocationMode === 'manual'
        ? state.categories.filter((c) => isPocketCategory(c))
        : state.categories.filter((c) => c.ratio > 0 && !c.off);
    if (allocated[0]) setCategoryId(allocated[0].id);
    setReceiptId(null);
    setReceiptError('');
  }

  function resolveTarget(): { goalId?: string; wishlistId?: string } {
    if (categoryId !== SAVINGS_CATEGORY || goalTarget === 'none') return {};
    if (goalTarget.startsWith('wish:')) return { wishlistId: goalTarget.slice(5) };
    if (goalTarget === 'auto') return { goalId: primaryGoal(state.goals)?.id };
    return { goalId: goalTarget };
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (amount <= 0) return;
    if (!walletId) {
      notify?.(translate('expenses.walletRequired', lang), { error: true });
      return;
    }
    const { goalId, wishlistId } = resolveTarget();

    if (editingId) {
      const previous = state.expenses.find((item) => item.id === editingId);
      const wasSavings = previous ? isSavingsOrEmergencyCategory(previous.categoryId, state.categories) : false;
      const isSavings = isSavingsOrEmergencyCategory(categoryId, state.categories);

      update((prev) => {
        let nextEndSavings = prev.endSavings;
        if (wasSavings && isSavings) {
          nextEndSavings = Math.max(0, nextEndSavings - (amount - (previous?.amount ?? 0)));
        } else if (wasSavings && !isSavings) {
          nextEndSavings += previous?.amount ?? 0;
        } else if (!wasSavings && isSavings) {
          nextEndSavings = Math.max(0, nextEndSavings - amount);
        }

        let nextWallets = prev.wallets;
        const prevWalletId = previous?.walletId;
        const prevAmount = previous?.amount ?? 0;

        if (prevWalletId === walletId && walletId) {
          nextWallets = nextWallets.map((w) =>
            w.id === walletId ? { ...w, balance: Math.max(0, w.balance - (amount - prevAmount)) } : w,
          );
        } else {
          if (prevWalletId) {
            nextWallets = nextWallets.map((w) =>
              w.id === prevWalletId ? { ...w, balance: w.balance + prevAmount } : w,
            );
          }
          if (walletId) {
            nextWallets = nextWallets.map((w) =>
              w.id === walletId ? { ...w, balance: Math.max(0, w.balance - amount) } : w,
            );
          }
        }

        return {
          ...prev,
          endSavings: nextEndSavings,
          wallets: nextWallets,
          expenses: prev.expenses.map((item) =>
            item.id === editingId
              ? {
                  ...item,
                  date,
                  categoryId,
                  note,
                  amount,
                  goalId,
                  wishlistId,
                  receiptId: receiptId ?? undefined,
                  walletId: walletId || undefined,
                }
              : item,
          ),
        };
      });
      if (previous?.receiptId && previous.receiptId !== receiptId) void deleteReceipt(previous.receiptId);
    } else {
      const isSavings = isSavingsOrEmergencyCategory(categoryId, state.categories);
      const expense = {
        id: uid('exp'),
        date,
        categoryId,
        note: note.trim(),
        amount,
        goalId,
        wishlistId,
        receiptId: receiptId ?? undefined,
        walletId: walletId || undefined,
      };
      update((prev) => ({
        ...prev,
        endSavings: isSavings ? Math.max(0, prev.endSavings - amount) : prev.endSavings,
        wallets: walletId
          ? prev.wallets.map((w) =>
              w.id === walletId ? { ...w, balance: Math.max(0, w.balance - amount) } : w,
            )
          : prev.wallets,
        expenses: [expense, ...prev.expenses],
      }));
    }
    resetForm();
  }

  function remove(id: string) {
    const index = state.expenses.findIndex((item) => item.id === id);
    const target = state.expenses[index];
    if (!target) return;
    const wasSavings = isSavingsOrEmergencyCategory(target.categoryId, state.categories);

    update((prev) => ({
      ...prev,
      endSavings: wasSavings ? prev.endSavings + target.amount : prev.endSavings,
      wallets: target.walletId
        ? prev.wallets.map((w) =>
            w.id === target.walletId ? { ...w, balance: w.balance + target.amount } : w,
          )
        : prev.wallets,
      expenses: prev.expenses.filter((item) => item.id !== id),
    }));

    if (target.receiptId) void deleteReceipt(target.receiptId);
    if (editingId === id) resetForm();

    notify?.(translate('expenses.deletedToast', lang), {
      undo: () => {
        update((prev) => {
          const nextExpenses = [...prev.expenses];
          nextExpenses.splice(Math.min(index, nextExpenses.length), 0, { ...target, receiptId: undefined });
          return {
            ...prev,
            endSavings: wasSavings ? Math.max(0, prev.endSavings - target.amount) : prev.endSavings,
            wallets: target.walletId
              ? prev.wallets.map((w) =>
                  w.id === target.walletId ? { ...w, balance: Math.max(0, w.balance - target.amount) } : w,
                )
              : prev.wallets,
            expenses: nextExpenses,
          };
        });
      },
    });
  }

  function addCategory() {
    const trimmed = newCategory.trim();
    if (!trimmed) return;
    const id = uid('cat');
    update((prev) => ({
      ...prev,
      categories: [
        ...prev.categories,
        {
          id,
          name: trimmed,
          ratio: 0,
          builtin: false,
          color: CATEGORY_COLORS[prev.categories.length % CATEGORY_COLORS.length],
        },
      ],
    }));
    setCustomAddedId(id);
    setCategoryId(id);
    setShowCategoryForm(false);
    setNewCategory('');
  }

  return (
    <section className="card expenses-panel">
      <header className="card-head">
        <h2>{translate('expenses.title', lang)}</h2>
        <div className="card-head-actions">
          <span className="chip">
            {isEn
              ? `${state.expenses.length} ${state.expenses.length === 1 ? 'entry' : 'entries'}`
              : `${state.expenses.length} catatan`}
          </span>
        </div>
      </header>

      <form className="form-grid" id="form-expense" onSubmit={submit}>
        <div className="field">
          <label htmlFor="exp-date">{translate('expenses.date', lang)}</label>
          <input
            id="exp-date"
            className="input input-date"
            type="date"
            value={date}
            required
            onChange={(e) => setDate(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="exp-cat">{translate('expenses.category', lang)}</label>
          <select
            id="exp-cat"
            className="input"
            title={isEn ? 'Select Expense Category' : 'Pilih Kategori Pengeluaran'}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {formCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.ratio > 0 ? ` (${Math.round(c.ratio * 100)}%)` : ''}
              </option>
            ))}
          </select>
          {isSavingsOrEmergencyCategory(categoryId, state.categories) && (
            <p className="small" style={{ color: 'var(--primary)', margin: '4px 0 0 0' }}>
              {isEn
                ? `Spending in this category automatically deducts from your End-of-Period Savings (current balance: ${formatIDR(state.endSavings)}).`
                : `Pengeluaran di kategori ini otomatis motong Tabungan Akhir Periode kamu ya (saldo saat ini: ${formatIDR(state.endSavings)}).`}
            </p>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 6, alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-toggle-add-cat"
              style={{ fontSize: 11 }}
              onClick={() => setShowCategoryForm((v) => !v)}
            >
              {showCategoryForm
                ? isEn ? 'Cancel add category' : 'Batal tambah kategori'
                : isEn ? '+ Custom category' : '+ Kategori kustom'}
            </button>
          </div>
          {showCategoryForm && (
            <div className="add-cat-box" style={{ marginTop: 8, display: 'flex', gap: 6 }}>
              <input
                type="text"
                className="input input-sm input-new-cat"
                placeholder={isEn ? 'Category name...' : 'Nama kategori...'}
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              />
              <button type="button" className="btn btn-primary btn-sm btn-submit-add-cat" onClick={addCategory}>
                {isEn ? 'Save' : 'Simpan'}
              </button>
            </div>
          )}
        </div>

        {categoryId === SAVINGS_CATEGORY && (state.goals.length > 0 || state.wishlist.length > 0) && (
          <div className="field">
            <label htmlFor="exp-goal">{translate('expenses.targetLabel', lang)}</label>
            <select
              id="exp-goal"
              className="input"
              title={isEn ? 'Allocate to Goal' : 'Masukkan ke Target Tabungan'}
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
            >
              {state.goals.length > 0 && (
                <option value="auto">{translate('expenses.autoGoal', lang)}</option>
              )}
              <option value="none">{translate('expenses.noneGoal', lang)}</option>
              {state.goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} · {translate('expenses.targetGoalSuffix', lang)}
                </option>
              ))}
              {state.wishlist.map((w) => (
                <option key={w.id} value={`wish:${w.id}`}>
                  {w.name} · {translate('expenses.targetWishSuffix', lang)}
                </option>
              ))}
            </select>
            <span className="muted small">{translate('expenses.targetNotice', lang)}</span>
          </div>
        )}

        <div className="field">
          <label htmlFor="exp-wallet">{translate('expenses.walletSourceLabel', lang)}</label>
          <select
            id="exp-wallet"
            className="input"
            title={isEn ? 'Select Source Wallet' : 'Pilih Dompet / E-Wallet Sumber'}
            value={walletId}
            onChange={(e) => setWalletId(e.target.value)}
          >
            <option value="">{translate('expenses.walletNoneOption', lang)}</option>
            {state.wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({isEn ? 'Balance:' : 'Saldo:'} {formatIDR(w.balance)})
              </option>
            ))}
          </select>
          {walletId && selectedWallet && (
            <span className="muted small">
              {isEn ? 'Remaining wallet balance: ' : 'Sisa saldo dompet ini: '}
              <strong>{formatIDR(walletRemaining)}</strong>
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="exp-note">{translate('expenses.noteLabel', lang)}</label>
          <input
            id="exp-note"
            className="input"
            placeholder={translate('expenses.notePlaceholder', lang)}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="exp-amount">{translate('expenses.amountLabel', lang)}</label>
          <MoneyInput id="exp-amount" value={amount} onValueChange={setAmount} />
          <div className="quick-add-group" style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
            {QUICK_ADDS.map((val) => (
              <button
                key={val}
                type="button"
                className="chip btn-quick-add"
                onClick={() => setAmount((prev) => prev + val)}
              >
                +{formatIDR(val)}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label htmlFor="exp-receipt">{translate('expenses.receiptLabel', lang)}</label>
          <input
            id="exp-receipt"
            className="input input-receipt"
            type="file"
            accept="image/*"
            title={isEn ? 'Upload Receipt Image' : 'Unggah Foto Bukti Transaksi'}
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
            <div className="receipt-attached-row" style={{ marginTop: 6, display: 'flex', gap: 8, alignItems: 'center' }}>
              <span className="chip">{translate('expenses.receiptAttached', lang)}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-detach-receipt"
                onClick={() => setReceiptId(null)}
              >
                {translate('expenses.detachReceipt', lang)}
              </button>
            </div>
          )}
          {receiptError && <p className="error-msg">{receiptError}</p>}
        </div>

        <div className="form-actions" style={{ display: 'flex', gap: 8 }}>
          <button type="submit" className="btn btn-primary" disabled={amount <= 0}>
            {editingId ? translate('expenses.saveChange', lang) : translate('expenses.submit', lang)}
          </button>
          {editingId && (
            <button type="button" className="btn btn-ghost btn-cancel-edit" onClick={resetForm}>
              {translate('expenses.cancel', lang)}
            </button>
          )}
        </div>
      </form>

      <div className="tx-filter-bar">
        <div className="filter-controls-grid">
          <div className="search-input-wrap">
            <input
              type="text"
              className="input input-sm input-search"
              placeholder={translate('expenses.searchPlaceholder', lang)}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="search-clear-btn"
                aria-label={isEn ? 'Clear search' : 'Hapus pencarian'}
                onClick={() => setQuery('')}
              >
                <CloseIcon />
              </button>
            )}
          </div>
          <select
            className="input select-filter-cat"
            aria-label="Filter kategori"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="all">{translate('expenses.filterCatAll', lang)}</option>
            {filterCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            className="input select-filter-month"
            aria-label="Filter bulan"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
          >
            <option value="all">{translate('expenses.filterMonthAll', lang)}</option>
            {monthKeys.map((k) => (
              <option key={k} value={k}>
                {monthLabel(k)}
              </option>
            ))}
          </select>
          <select
            className="input select-sort-by"
            aria-label="Urutan"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          >
            <option value="date">{translate('expenses.sortNewest', lang)}</option>
            <option value="date_asc">{translate('expenses.sortOldest', lang)}</option>
            <option value="amount">{translate('expenses.sortLargest', lang)}</option>
            <option value="amount_asc">{translate('expenses.sortSmallest', lang)}</option>
          </select>
        </div>

        <div className="quick-filter-chips">
          {(['all', 'this_month', 'last_7_days'] as const).map((range) => (
            <button
              key={range}
              type="button"
              className={`filter-chip${timeRange === range ? ' filter-chip-active' : ''}`}
              onClick={() => setTimeRange(range)}
            >
              {range === 'all'
                ? translate('expenses.rangeAll', lang)
                : range === 'this_month'
                ? translate('expenses.rangeThisMonth', lang)
                : translate('expenses.range7Days', lang)}
            </button>
          ))}
        </div>

        <div className="filter-summary-row">
          <span className="muted small">
            {isEn
              ? `Showing ${visible.length} of ${state.expenses.length} entries · Total `
              : `Menampilkan ${visible.length} dari ${state.expenses.length} catatan · Total `}
            <strong>{formatIDR(totalVisible)}</strong>
          </span>
          {hasActiveFilter && (
            <button
              type="button"
              className="btn btn-ghost btn-sm filter-reset-btn"
              onClick={() => {
                setQuery('');
                setFilterCategory('all');
                setFilterMonth('all');
                setTimeRange('all');
                setSortBy('date');
              }}
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      <ul className="tx-list">
        {visible.length === 0 ? (
          <li className="empty empty-state-box">
            <strong>{isEn ? 'No expense entries yet' : 'Belum ada catatan pengeluaran'}</strong>
            <span className="muted small">
              {hasActiveFilter
                ? isEn
                  ? 'No expenses match your active filter.'
                  : 'Tidak ada pengeluaran yang cocok dengan filter kamu.'
                : isEn
                ? 'Start recording your expenses with the form above or the [+ Expense] button!'
                : 'Yuk catat pengeluaran pertamamu lewat form di atas atau tombol [+ Pengeluaran]!'}
            </span>
          </li>
        ) : (
          visible.map((item) => {
            const category = categoryMap.get(item.categoryId);
            const wallet = item.walletId ? state.wallets.find((w) => w.id === item.walletId) : undefined;
            return (
              <li
                key={item.id}
                className={`tx${editingId === item.id ? ' tx-active' : ''}`}
                data-id={item.id}
              >
                <span className="tx-dot" style={{ background: category?.color ?? '#868e96' }} />
                <span className="tx-main">
                  <strong>{item.note || category?.name || (isEn ? 'Expense' : 'Pengeluaran')}</strong>
                  <span className="muted small">
                    {formatShortDate(item.date)} ·{' '}
                    {category?.name ?? (isEn ? 'Uncategorized' : 'Tanpa kategori')}
                    {wallet ? ` · ${wallet.name}` : ''}
                  </span>
                </span>
                <span className="tx-amount tx-out tabular-nums">
                  <span className="tx-kind-badge tx-kind-out" aria-label={isEn ? 'Expense' : 'Pengeluaran'}>
                    <span aria-hidden="true">↓</span> {isEn ? 'Out' : 'Keluar'}
                  </span>
                  −{formatIDR(item.amount)}
                </span>
                <span className="tx-actions">
                  {item.receiptId && <ReceiptView id={item.receiptId} lang={lang} />}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-edit-tx"
                    onClick={() => {
                      setEditingId(item.id);
                      setDate(item.date);
                      setCategoryId(item.categoryId);
                      setNote(item.note);
                      setAmount(item.amount);
                      setWalletId(item.walletId || '');
                      setGoalTarget(
                        item.wishlistId ? `wish:${item.wishlistId}` : item.goalId ? item.goalId : 'none',
                      );
                      setReceiptId(item.receiptId ?? null);
                      setReceiptError('');
                    }}
                  >
                    {translate('expenses.edit', lang)}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger btn-delete-tx"
                    onClick={() => remove(item.id)}
                  >
                    {translate('expenses.delete', lang)}
                  </button>
                </span>
              </li>
            );
          })
        )}
      </ul>
    </section>
  );
}
