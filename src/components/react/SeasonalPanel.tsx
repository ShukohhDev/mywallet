import { useState } from 'react';
import type { AppState, Language, SeasonalFund } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import type { NotifyFn, UpdateStateFn } from '../../types/ui';
import { formatIDR, todayISO } from '../../lib/money';
import { END_SAVINGS_WALLET_ID, SAVINGS_CATEGORY } from '../../lib/state';
import { uid } from '../../lib/id';
import { translate } from '../../lib/i18n';
import { MoneyInput } from './ui/MoneyInput';
import { ProgressBar } from './ui/ProgressBar';

export function SeasonalPanel({
  state,
  derived,
  update,
  notify,
  lang = 'id',
}: {
  state: AppState;
  derived: DerivedState;
  update: UpdateStateFn;
  notify?: NotifyFn;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const [deposits, setDeposits] = useState<Record<string, number>>({});
  const [sources, setSources] = useState<Record<string, string>>({});

  const seasonal = Array.isArray(state.seasonal) ? state.seasonal : [];
  const seasonalSavings = derived?.seasonalSavings ?? {};

  function newDeposit(seasonalId: string, name: string | undefined, amount: number) {
    return {
      id: uid('exp'),
      date: todayISO(),
      categoryId: SAVINGS_CATEGORY,
      note: (isEn ? `Deposit ${name ?? 'seasonal fund'}` : `Setoran ${name ?? 'dana musiman'}`).trim(),
      amount,
      seasonalId,
    };
  }

  function addItem() {
    update((prev) => ({
      ...prev,
      seasonal: [
        ...prev.seasonal,
        {
          id: uid('season'),
          name: isEn ? `Fund ${prev.seasonal.length + 1}` : `Dana ${prev.seasonal.length + 1}`,
          target: 0,
          saved: 0,
        },
      ],
    }));
  }

  function patchItem(id: string, patch: Partial<SeasonalFund>) {
    update((s) => ({
      ...s,
      seasonal: s.seasonal.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  function removeItem(id: string) {
    update((s) => ({ ...s, seasonal: s.seasonal.filter((item) => item.id !== id) }));
  }

  function setor(id: string) {
    const amount = deposits[id] ?? 0;
    if (amount <= 0) return;
    const item = seasonal.find((fund) => fund.id === id);
    const sourceKey = sources[id] ?? `wallet:${state.wallets[0]?.id ?? ''}`;

    if (sourceKey === 'pot') {
      if (amount > state.endSavings) {
        notify?.(
          isEn
            ? `Savings Pocket balance is insufficient (balance ${formatIDR(state.endSavings)}).`
            : `Saku Tabungan tidak cukup (saldo ${formatIDR(state.endSavings)}).`,
        );
        return;
      }
      update((prev) => ({
        ...prev,
        endSavings: Math.max(0, prev.endSavings - amount),
        expenses: [newDeposit(id, item?.name, amount), ...prev.expenses],
      }));
      setDeposits((prev) => ({ ...prev, [id]: 0 }));
      return;
    }

    const walletId = sourceKey.startsWith('wallet:') ? sourceKey.slice(7) : '';
    const wallet = state.wallets.find((entry) => entry.id === walletId);
    if (!wallet || amount > wallet.balance) {
      notify?.(
        isEn
          ? `${wallet?.name ?? 'Wallet'} balance is insufficient (balance ${formatIDR(wallet?.balance ?? 0)}).`
          : `${wallet?.name ?? 'Dompet'} tidak cukup (saldo ${formatIDR(wallet?.balance ?? 0)}).`,
      );
      return;
    }

    update((prev) => ({
      ...prev,
      wallets: prev.wallets.map((entry) =>
        entry.id === walletId ? { ...entry, balance: Math.max(0, entry.balance - amount) } : entry,
      ),
      expenses: [{ ...newDeposit(id, item?.name, amount), walletId }, ...prev.expenses],
    }));
    setDeposits((prev) => ({ ...prev, [id]: 0 }));
  }

  return (
    <section className="card seasonal-panel">
      <header className="card-head">
        <h2>{translate('seasonal.title', lang)}</h2>
        <span className="muted small">{translate('seasonal.sub', lang)}</span>
      </header>

      <div className="goal-list">
        {seasonal.map((item) => {
          const logged = seasonalSavings[item.id] ?? 0;
          const effective = item.saved + logged;
          const percent = item.target > 0 ? Math.min(100, Math.round((effective / item.target) * 100)) : 0;
          const remaining = Math.max(0, item.target - effective);
          const daysLeft =
            item.dueDate && item.dueDate >= todayISO()
              ? Math.ceil((new Date(item.dueDate).getTime() - new Date(todayISO()).getTime()) / 86_400_000)
              : null;
          const sourceVal = sources[item.id] ?? `wallet:${state.wallets[0]?.id ?? ''}`;
          const depVal = deposits[item.id] ?? 0;

          return (
            <article key={item.id} className="goal" data-id={item.id}>
              <header className="goal-head">
                <input
                  className="input input-name"
                  value={item.name}
                  aria-label={isEn ? 'Seasonal fund name' : 'Nama dana musiman'}
                  onChange={(e) => patchItem(item.id, { name: e.target.value })}
                />
                <div className="goal-head-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger btn-delete-seasonal"
                    onClick={() => removeItem(item.id)}
                  >
                    {isEn ? 'Delete' : 'Hapus'}
                  </button>
                </div>
              </header>

              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Target (Rp)</label>
                  <MoneyInput
                    className="input-season-target"
                    value={item.target}
                    onValueChange={(val) => patchItem(item.id, { target: val })}
                  />
                </div>
                <div className="field">
                  <label>{isEn ? 'Initial balance (optional)' : 'Saldo awal (opsional)'}</label>
                  <MoneyInput
                    className="input-season-saved"
                    value={item.saved}
                    onValueChange={(val) => patchItem(item.id, { saved: val })}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`season-due-${item.id}`}>
                    {isEn ? 'Target date (optional)' : 'Tanggal tujuan (opsional)'}
                  </label>
                  <input
                    id={`season-due-${item.id}`}
                    className="input input-season-due"
                    type="date"
                    value={item.dueDate ?? ''}
                    onChange={(e) => patchItem(item.id, { dueDate: e.target.value === '' ? undefined : e.target.value })}
                  />
                </div>
                <div className="field" style={{ display: 'flex', alignItems: 'flex-end' }}>
                  {daysLeft !== null && (
                    <span className="chip chip-days-left">
                      {isEn ? `${daysLeft} days left` : `${daysLeft} hari lagi`}
                    </span>
                  )}
                </div>
              </div>

              <div className="goal-progress">
                <div style={{ margin: '8px 0' }}>
                  <ProgressBar percent={percent} color="var(--accent)" height={8} />
                </div>
                <span className="muted small seasonal-progress-meta">
                  {formatIDR(effective)} / {formatIDR(item.target)} ({percent}%)
                  {item.target > 0
                    ? remaining > 0
                      ? isEn
                        ? ` · ${formatIDR(remaining)} left`
                        : ` · kurang ${formatIDR(remaining)} lagi`
                      : isEn
                      ? ' · target reached!'
                      : ' · asik, target udah tembus!'
                    : ''}
                </span>
                <span className="muted small seasonal-progress-logged">
                  {logged > 0
                    ? isEn
                      ? `= initial ${formatIDR(item.saved)} + recorded deposits ${formatIDR(logged)}`
                      : `= saldo awal ${formatIDR(item.saved)} + setoran tercatat ${formatIDR(logged)}`
                    : ''}
                </span>
              </div>

              <div className="inline-form">
                <select
                  className="input select-season-source"
                  aria-label={`${isEn ? 'Deposit source' : 'Sumber setoran'} ${item.name}`}
                  title={`${isEn ? 'Select Deposit Source for' : 'Pilih Sumber Setoran'} ${item.name}`}
                  value={sourceVal}
                  onChange={(e) => setSources((prev) => ({ ...prev, [item.id]: e.target.value }))}
                >
                  <option value="pot">
                    {isEn ? 'Savings Pocket' : 'Saku Tabungan'} ({formatIDR(state.endSavings)})
                  </option>
                  {state.wallets
                    .filter((w) => w.id !== END_SAVINGS_WALLET_ID)
                    .map((w) => (
                      <option key={w.id} value={`wallet:${w.id}`}>
                        {w.name} ({formatIDR(w.balance)})
                      </option>
                    ))}
                </select>
                <MoneyInput
                  className="input-season-deposit"
                  placeholder={isEn ? 'Deposit amount' : 'Nominal setoran'}
                  value={depVal}
                  onValueChange={(val) => setDeposits((prev) => ({ ...prev, [item.id]: val }))}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-setor-seasonal"
                  disabled={depVal <= 0}
                  onClick={() => setor(item.id)}
                >
                  {isEn ? 'Deposit' : 'Setor'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <button type="button" className="btn btn-ghost btn-add-seasonal" onClick={addItem}>
        {isEn ? '+ Add seasonal fund' : '+ Tambah dana musiman'}
      </button>
      {seasonal.length === 0 && <p className="muted small">{translate('seasonal.empty', lang)}</p>}
    </section>
  );
}
