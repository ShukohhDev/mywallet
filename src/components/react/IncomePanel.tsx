import { useState } from 'react';
import type { AppState, IncomeDestination, Language } from '../../types/finance';
import type { NotifyFn, UpdateStateFn } from '../../types/ui';
import { formatIDR, formatShortDate, monthKey, todayISO } from '../../lib/money';
import { END_SAVINGS_WALLET_ID, INCOME_SOURCES } from '../../lib/state';
import { uid } from '../../lib/id';
import { deleteReceipt, saveReceipt } from '../../lib/receipts';
import { translate } from '../../lib/i18n';
import { MoneyInput } from './ui/MoneyInput';
import { ReceiptView } from './ui/ReceiptView';

function destinationKey(dest?: IncomeDestination): string {
  if (!dest || dest.kind === 'jajan') return 'jajan';
  if (dest.kind === 'pot') return 'pot';
  return `wallet:${dest.walletId}`;
}

function parseDestination(raw: string): IncomeDestination {
  if (!raw || raw === 'jajan') return { kind: 'jajan' };
  if (raw === 'pot') return { kind: 'pot' };
  if (raw.startsWith('wallet:')) return { kind: 'wallet', walletId: raw.slice(7) };
  return { kind: 'jajan' };
}

function destinationLabel(state: AppState, dest?: IncomeDestination): string {
  if (!dest || dest.kind === 'jajan') return '';
  if (dest.kind === 'pot') return 'Saku Tabungan';
  const wallet = state.wallets.find((w) => w.id === dest.walletId);
  return wallet ? wallet.name : 'Dompet';
}

function applyDestinationLocal(state: AppState, dest: IncomeDestination | undefined, delta: number): AppState {
  if (!dest || dest.kind === 'jajan' || delta === 0) return state;
  if (dest.kind === 'pot') {
    return { ...state, endSavings: Math.max(0, state.endSavings + delta) };
  }
  return {
    ...state,
    wallets: state.wallets.map((w) =>
      w.id === dest.walletId ? { ...w, balance: Math.max(0, w.balance + delta) } : w,
    ),
  };
}

export interface IncomePanelProps {
  state: AppState;
  update: UpdateStateFn;
  notify?: NotifyFn;
  lang?: Language;
}

export function IncomePanel({ state, update, notify, lang = 'id' }: IncomePanelProps) {
  const isEn = lang === 'en';
  const [date, setDate] = useState(todayISO());
  const [source, setSource] = useState<string>(INCOME_SOURCES[0]);
  const [amount, setAmount] = useState(0);
  const [destKey, setDestKey] = useState('jajan');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState('');
  const [query, setQuery] = useState('');
  const [filterMonth, setFilterMonth] = useState('all');
  const [timeRange, setTimeRange] = useState<'all' | 'this_month' | 'last_7_days'>('all');

  function resetForm() {
    setDate(todayISO());
    setSource(INCOME_SOURCES[0]);
    setAmount(0);
    setDestKey('jajan');
    setEditingId(null);
    setReceiptId(null);
    setReceiptError('');
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (amount <= 0) return;
    const label = source.trim() || INCOME_SOURCES[0];
    const destination = parseDestination(destKey);

    if (editingId) {
      update((s) => {
        const previous = s.incomes.find((item) => item.id === editingId);
        if (!previous) return s;
        let next = applyDestinationLocal(s, previous.destination, -previous.amount);
        next = applyDestinationLocal(next, destination, amount);
        return {
          ...next,
          incomes: next.incomes.map((item) =>
            item.id === editingId
              ? { ...item, date, source: label, amount, destination, receiptId: receiptId ?? undefined }
              : item,
          ),
        };
      });
    } else {
      const income = {
        id: uid('inc'),
        date,
        source: label,
        amount,
        destination,
        receiptId: receiptId ?? undefined,
      };
      update((s) => applyDestinationLocal({ ...s, incomes: [income, ...s.incomes] }, destination, amount));
    }
    resetForm();
  }

  function remove(id: string) {
    const index = state.incomes.findIndex((item) => item.id === id);
    const target = state.incomes[index];
    if (!target) return;

    update((prev) => {
      const afterBal = applyDestinationLocal(prev, target.destination, -target.amount);
      return { ...afterBal, incomes: prev.incomes.filter((item) => item.id !== id) };
    });
    if (target.receiptId) void deleteReceipt(target.receiptId);
    if (editingId === id) resetForm();

    notify?.('Pemasukan dihapus.', {
      undo: () =>
        update((prev) => {
          const nextIncomes = [...prev.incomes];
          nextIncomes.splice(Math.min(index, nextIncomes.length), 0, { ...target, receiptId: undefined });
          return { ...applyDestinationLocal(prev, target.destination, target.amount), incomes: nextIncomes };
        }),
    });
  }

  const manualTotal = state.incomes.reduce((sum, item) => sum + item.amount, 0);
  const keyword = query.trim().toLowerCase();
  const thisMonth = monthKey(todayISO());

  const visible = state.incomes
    .filter((item) => {
      if (filterMonth !== 'all' && monthKey(item.date) !== filterMonth) return false;
      if (timeRange === 'this_month' && monthKey(item.date) !== thisMonth) return false;
      if (timeRange === 'last_7_days') {
        const diffDays = Math.floor((Date.now() - new Date(item.date).getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0 || diffDays > 7) return false;
      }
      if (keyword) {
        const dest = destinationLabel(state, item.destination);
        const haystack = `${item.source} ${dest} ${item.amount} ${formatIDR(item.amount)}`.toLowerCase();
        if (!haystack.includes(keyword)) return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  const totalVisible = visible.reduce((sum, item) => sum + item.amount, 0);
  const hasActiveFilter = query !== '' || filterMonth !== 'all' || timeRange !== 'all';

  return (
    <section className="card income-panel">
      <header className="card-head">
        <h2>{isEn ? 'Other Income' : 'Pemasukan Lain'}</h2>
        <span className="muted small">
          {isEn ? 'total' : 'total'} {formatIDR(manualTotal)}
        </span>
      </header>

      <p className="muted small">
        {isEn
          ? 'Your allowance is distributed evenly per day and automatically recorded as income. Here you can add other income such as bonuses or earnings.'
          : 'Uang jajan dibagi rata per hari dan otomatis tercatat sebagai pemasukan. Di sini kamu menambah pemasukan lain seperti uang lebaran atau hasil kerja.'}
      </p>

      <form className="form-grid" id="form-income" onSubmit={submit}>
        <div className="field">
          <label htmlFor="inc-date">{translate('income.date', lang)}</label>
          <input
            id="inc-date"
            className="input"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="inc-source">{translate('income.sourceLabel', lang)}</label>
          <select
            id="inc-source"
            className="input"
            title={isEn ? 'Select Income Source' : 'Pilih Sumber Pemasukan'}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          >
            {!(INCOME_SOURCES as readonly string[]).includes(source) && (
              <option value={source}>{source}</option>
            )}
            {INCOME_SOURCES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="inc-amount">{translate('income.amountLabel', lang)}</label>
          <MoneyInput id="inc-amount" value={amount} onValueChange={setAmount} />
        </div>

        <div className="field">
          <label htmlFor="inc-dest">{translate('income.destLabel', lang)}</label>
          <select
            id="inc-dest"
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
                  {w.name}
                </option>
              ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="inc-receipt">{isEn ? 'Receipt (optional)' : 'Bukti (opsional)'}</label>
          <input
            id="inc-receipt"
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
                .catch(() => setReceiptError('Gagal menyimpan bukti.'));
            }}
          />
          {receiptId && (
            <div className="inline-form">
              <span className="chip">{isEn ? 'Receipt attached' : 'Bukti terlampir'}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-detach-receipt"
                onClick={() => {
                  const previous = editingId
                    ? state.incomes.find((item) => item.id === editingId)?.receiptId
                    : undefined;
                  if (previous && previous !== receiptId) void deleteReceipt(previous);
                  setReceiptId(null);
                }}
              >
                {isEn ? 'Detach' : 'Lepas'}
              </button>
            </div>
          )}
          {receiptError && <span className="text-danger small">{receiptError}</span>}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn" disabled={amount <= 0}>
            {editingId ? translate('income.saveChange', lang) : isEn ? 'Add income' : 'Tambah pemasukan'}
          </button>
          {editingId && (
            <button type="button" className="btn btn-ghost btn-cancel-edit" onClick={resetForm}>
              {translate('income.cancel', lang)}
            </button>
          )}
        </div>
      </form>

      <div className="filter-panel-card">
        <div className="filter-row">
          <div className="search-input-wrap">
            <input
              className="input input-search"
              placeholder={isEn ? 'Search source or amount…' : 'Cari sumber atau nominal…'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="input filter-month-select"
            title={isEn ? 'Filter by Month' : 'Saring Berdasarkan Bulan'}
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
          >
            <option value="all">{isEn ? 'All Months' : 'Semua Bulan'}</option>
            <option value={thisMonth}>{isEn ? 'This Month' : 'Bulan Ini'}</option>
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
              {range === 'all' ? (isEn ? 'All time' : 'Semua') : range === 'this_month' ? (isEn ? 'This month' : 'Bulan ini') : isEn ? '7 days' : '7 hari'}
            </button>
          ))}
        </div>

        <div className="filter-summary-row">
          <span className="muted small">
            {isEn
              ? `Showing ${visible.length} of ${state.incomes.length} entries · Total `
              : `Menampilkan ${visible.length} dari ${state.incomes.length} catatan · Total `}
            <strong>{formatIDR(totalVisible)}</strong>
          </span>
          {hasActiveFilter && (
            <button
              type="button"
              className="btn btn-ghost btn-sm filter-reset-btn"
              onClick={() => {
                setQuery('');
                setFilterMonth('all');
                setTimeRange('all');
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
            <strong>{isEn ? 'No income entries yet' : 'Belum ada catatan pemasukan'}</strong>
            <span className="muted small">
              {isEn
                ? 'Add additional income with the form above.'
                : 'Yuk catat pemasukan tambahan pertamamu lewat form di atas!'}
            </span>
          </li>
        ) : (
          visible.map((item) => {
            const destLabel = destinationLabel(state, item.destination);
            return (
              <li
                key={item.id}
                className={`tx${editingId === item.id ? ' tx-active' : ''}`}
                data-id={item.id}
              >
                <span className="tx-dot" style={{ background: '#2f9e44' }} />
                <span className="tx-main">
                  <strong>{item.source}</strong>
                  <span className="muted small">
                    {formatShortDate(item.date)}
                    {destLabel ? ` · ${isEn ? 'to' : 'ke'} ${destLabel}` : ''}
                  </span>
                </span>
                <span className="tx-amount tx-in tabular-nums">
                  <span className="tx-kind-badge tx-kind-in" aria-label={isEn ? 'Income' : 'Pemasukan'}>
                    <span aria-hidden="true">↑</span> {isEn ? 'In' : 'Masuk'}
                  </span>
                  +{formatIDR(item.amount)}
                </span>
                <span className="tx-actions">
                  {item.receiptId && <ReceiptView id={item.receiptId} lang={lang} />}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-edit-tx"
                    onClick={() => {
                      setEditingId(item.id);
                      setDate(item.date);
                      setSource(item.source);
                      setAmount(item.amount);
                      setDestKey(destinationKey(item.destination));
                      setReceiptId(item.receiptId ?? null);
                      setReceiptError('');
                    }}
                  >
                    {isEn ? 'Edit' : 'Ubah'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger btn-delete-tx"
                    onClick={() => remove(item.id)}
                  >
                    {isEn ? 'Delete' : 'Hapus'}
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
