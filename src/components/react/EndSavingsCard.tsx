import { useState } from 'react';
import type { AppState, Language } from '../../types/finance';
import type { NotifyFn, UpdateStateFn } from '../../types/ui';
import { formatIDR } from '../../lib/money';
import { END_SAVINGS_WALLET_ID } from '../../lib/state';
import { appendActivity } from '../../lib/activity';
import { translate } from '../../lib/i18n';
import { MoneyInput } from './ui/MoneyInput';

export interface EndSavingsCardProps {
  state: AppState;
  update?: UpdateStateFn;
  notify?: NotifyFn;
  lang?: Language;
}

export function EndSavingsCard({ state, update, notify, lang = 'id' }: EndSavingsCardProps) {
  const isEn = lang === 'en';
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [transferDestId, setTransferDestId] = useState('');
  const [transferAmount, setTransferAmount] = useState(0);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'week' | 'month'>('all');

  const wallets = Array.isArray(state.wallets) ? state.wallets : [];
  const userWallets = wallets.filter((w) => w && w.id !== END_SAVINGS_WALLET_ID);
  const history = Array.isArray(state.endSavingsHistory) ? state.endSavingsHistory : [];
  const filteredHistory = history.filter((item) => historyFilter === 'all' || item.mode === historyFilter);
  const totalAccumulated = history.reduce((sum, item) => sum + (item.amount || 0), 0);
  const lastHistory = history[0];
  const activeDestId = transferDestId || userWallets[0]?.id || '';

  function confirmTransfer() {
    if (!update) return;
    if (transferAmount <= 0) {
      notify?.(
        isEn ? 'Enter an amount greater than Rp 0.' : 'Masukkan nominal pemindahan di atas Rp 0.',
        { error: true },
      );
      return;
    }
    if (transferAmount > state.endSavings) {
      notify?.(
        isEn
          ? 'Transfer amount exceeds End-of-Period Savings balance.'
          : 'Nominal pemindahan melebihi saldo Tabungan Akhir Periode.',
        { error: true },
      );
      return;
    }
    const dest = userWallets.find((w) => w.id === activeDestId);
    if (!dest) {
      notify?.(
        isEn ? 'Select a destination wallet first.' : 'Pilih dompet tujuan pemindahan terlebih dahulu.',
        { error: true },
      );
      return;
    }

    const amt = transferAmount;
    update((prev) => {
      const nextEndSavings = Math.max(0, prev.endSavings - amt);
      const nextWallets = prev.wallets.map((w) => {
        if (w.id === END_SAVINGS_WALLET_ID) {
          return { ...w, balance: Math.max(0, w.balance - amt) };
        }
        if (w.id === dest.id) {
          return { ...w, balance: w.balance + amt };
        }
        return w;
      });
      const updatedState = appendActivity(
        prev,
        'pemasukan',
        isEn
          ? `Transferred End-of-Period Savings ${formatIDR(amt)} to ${dest.name}`
          : `Memindahkan saldo Tabungan Akhir Periode ${formatIDR(amt)} ke ${dest.name}`,
      );
      return {
        ...updatedState,
        endSavings: nextEndSavings,
        wallets: nextWallets,
      };
    });
    notify?.(
      isEn
        ? `Successfully transferred ${formatIDR(amt)} to ${dest.name}.`
        : `Berhasil memindahkan ${formatIDR(amt)} ke ${dest.name}.`,
    );
    setIsTransferOpen(false);
    setTransferAmount(0);
  }

  return (
    <>
      <section className="card aset-card end-savings-card" aria-label="Tabungan akhir periode">
        <header className="card-head">
          <h2>{translate('endsavings.title', lang)}</h2>
          <span className="badge badge-accent" style={{ fontSize: '0.75rem', padding: '4px 8px' }}>
            {isEn ? 'Current Period' : 'Periode Berjalan'}
          </span>
        </header>
        <p className="aset-total">{formatIDR(state.endSavings)}</p>

        <p className="muted small" style={{ marginTop: 10, lineHeight: 1.5 }}>
          {state.endSavings > 0
            ? isEn
              ? 'Leftover budget for the current period. When the period changes, it is archived into history below and resets to Rp 0.'
              : 'Sisa bersih uang jajan untuk periode berjalan. Saat periode berganti, saldo otomatis diarsipkan ke riwayat di bawah lalu direset ke Rp 0.'
            : isEn
            ? 'No leftover yet. Leftovers are archived into history below when the period changes.'
            : 'Belum ada sisa. Saat periode berganti, sisa bersih uang jajan otomatis dicatat ke riwayat di bawah.'}
          {lastHistory && lastHistory.amount > 0 && (
            <>
              <br />
              <span className="last-swept-note">
                {isEn ? 'Previous period saved:' : 'Sisa periode lalu:'}{' '}
                <strong>{formatIDR(lastHistory.amount)}</strong>
              </span>
            </>
          )}
        </p>

        {update && state.endSavings > 0 && userWallets.length > 0 && (
          <div className="end-savings-actions" style={{ marginTop: 14 }}>
            {!isTransferOpen ? (
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-transfer-savings"
                style={{ width: '100%' }}
                onClick={() => {
                  setTransferAmount(state.endSavings);
                  if (!transferDestId && userWallets[0]) setTransferDestId(userWallets[0].id);
                  setIsTransferOpen(true);
                }}
              >
                {translate('endsavings.btnOpenTransfer', lang)}
              </button>
            ) : (
              <div
                className="transfer-form-card"
                style={{
                  background: 'var(--surface-muted, rgba(0, 0, 0, 0.03))',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: 12,
                  marginTop: 8,
                }}
              >
                <h4 style={{ margin: '0 0 10px 0', fontSize: '0.9rem' }}>
                  {translate('endsavings.transferTitle', lang)}
                </h4>
                <div style={{ marginBottom: 10 }}>
                  <label htmlFor="tf-dest-wallet" className="label small" style={{ display: 'block', marginBottom: 4 }}>
                    {translate('endsavings.chooseDest', lang)}
                  </label>
                  <select
                    id="tf-dest-wallet"
                    className="input input-sm"
                    style={{ width: '100%' }}
                    value={activeDestId}
                    onChange={(e) => setTransferDestId(e.target.value)}
                  >
                    {userWallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatIDR(w.balance)})
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: 12 }}>
                  <label htmlFor="tf-end-savings-amt" className="label small" style={{ display: 'block', marginBottom: 4 }}>
                    {translate('endsavings.amountLabel', lang)}
                  </label>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <div style={{ flex: 1 }}>
                      <MoneyInput
                        id="tf-end-savings-amt"
                        value={transferAmount}
                        onValueChange={setTransferAmount}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost btn-all-amt"
                      title={isEn ? 'Transfer full amount' : 'Pindahkan seluruh saldo'}
                      onClick={() => setTransferAmount(state.endSavings)}
                    >
                      {translate('endsavings.allBtn', lang)}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost btn-cancel-transfer"
                    onClick={() => setIsTransferOpen(false)}
                  >
                    {translate('endsavings.cancelBtn', lang)}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary btn-confirm-transfer"
                    onClick={confirmTransfer}
                  >
                    {translate('endsavings.confirmBtn', lang)}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <section
        className="card end-savings-history-card"
        style={{ marginTop: 16 }}
        aria-label={translate('endsavings.historyTitle', lang)}
      >
        <header
          className="card-head"
          style={{ marginBottom: 12, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{translate('endsavings.historyTitle', lang)}</h3>
          </div>
          <div className="nav-chips" style={{ display: 'flex', gap: 4 }}>
            {(['all', 'week', 'month'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                className={`nav-chip btn-esh-filter${historyFilter === filter ? ' nav-chip-on' : ''}`}
                onClick={() => setHistoryFilter(filter)}
              >
                {filter === 'all'
                  ? translate('endsavings.filterAll', lang)
                  : filter === 'week'
                  ? translate('endsavings.filterWeek', lang)
                  : translate('endsavings.filterMonth', lang)}
              </button>
            ))}
          </div>
        </header>

        <div
          style={{
            padding: '10px 14px',
            background: 'var(--surface-2)',
            borderRadius: 'var(--radius-sm)',
            marginBottom: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span className="muted small">{translate('endsavings.totalAccumulated', lang)}</span>
          <strong style={{ color: 'var(--ok)', fontSize: '1.05rem' }}>{formatIDR(totalAccumulated)}</strong>
        </div>

        {filteredHistory.length === 0 ? (
          <div
            className="empty-state"
            style={{
              padding: 24,
              textAlign: 'center',
              border: '1px dashed var(--border)',
              borderRadius: 'var(--radius-sm)',
            }}
          >
            <p className="muted small" style={{ margin: 0 }}>
              {translate('endsavings.emptyHistory', lang)}
            </p>
          </div>
        ) : (
          <div
            className="end-savings-history-list"
            style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 380, overflowY: 'auto' }}
          >
            {filteredHistory.map((item, idx) => (
              <article
                key={item.id ?? idx}
                className="history-item-row"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 12px',
                  background: 'var(--surface-2)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-soft, var(--border))',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: '0.88rem' }}>
                      {item.periodLabel ||
                        (item.mode === 'week'
                          ? isEn ? 'Weekly Period' : 'Periode Mingguan'
                          : isEn ? 'Monthly Period' : 'Periode Bulanan')}
                    </strong>
                    <span className="chip" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                      {item.mode === 'week' ? (isEn ? 'Week' : 'Minggu') : isEn ? 'Month' : 'Bulan'}
                    </span>
                  </div>
                  {item.date && (
                    <span className="muted small" style={{ fontSize: '0.75rem', display: 'block', marginTop: 2 }}>
                      {item.date}
                    </span>
                  )}
                </div>
                <strong style={{ color: 'var(--ok)', fontSize: '0.95rem', whiteSpace: 'nowrap' }}>
                  + {formatIDR(item.amount)}
                </strong>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
