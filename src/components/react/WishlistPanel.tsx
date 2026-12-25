import { useState } from 'react';
import type { AppState, Language, WishlistItem } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import type { UpdateStateFn } from '../../types/ui';
import { formatIDR, todayISO } from '../../lib/money';
import { SAVINGS_CATEGORY } from '../../lib/state';
import { uid } from '../../lib/id';
import { translate } from '../../lib/i18n';
import { MoneyInput } from './ui/MoneyInput';
import { ProgressBar } from './ui/ProgressBar';

export function WishlistPanel({
  state,
  derived,
  update,
  lang = 'id',
}: {
  state: AppState;
  derived: DerivedState;
  update: UpdateStateFn;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const [deposits, setDeposits] = useState<Record<string, number>>({});

  function addItem() {
    update((s) => ({
      ...s,
      wishlist: [
        ...s.wishlist,
        {
          id: uid('wish'),
          name: isEn ? `Wishlist ${s.wishlist.length + 1}` : `Incaran ${s.wishlist.length + 1}`,
          price: 0,
          saved: 0,
        },
      ],
    }));
  }

  function patchItem(id: string, patch: Partial<WishlistItem>) {
    update((s) => ({
      ...s,
      wishlist: s.wishlist.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  function removeItem(id: string) {
    update((s) => ({ ...s, wishlist: s.wishlist.filter((item) => item.id !== id) }));
  }

  function setor(id: string) {
    const amount = deposits[id] ?? 0;
    if (amount <= 0) return;
    const item = state.wishlist.find((wish) => wish.id === id);
    update((prev) => ({
      ...prev,
      expenses: [
        {
          id: uid('exp'),
          date: todayISO(),
          categoryId: SAVINGS_CATEGORY,
          note: isEn ? `Deposit ${item?.name ?? 'wishlist'}`.trim() : `Setoran ${item?.name ?? 'incaran'}`.trim(),
          amount,
          wishlistId: id,
        },
        ...prev.expenses,
      ],
    }));
    setDeposits((prev) => ({ ...prev, [id]: 0 }));
  }

  return (
    <section className="card wishlist-panel">
      <header className="card-head">
        <h2>{translate('wishlist.title', lang)}</h2>
        <span className="muted small">{translate('wishlist.sub', lang)}</span>
      </header>

      <div className="goal-list">
        {state.wishlist.map((item) => {
          const logged = derived.wishlistSavings[item.id] ?? 0;
          const effective = item.saved + logged;
          const percent = item.price > 0 ? Math.min(100, Math.round((effective / item.price) * 100)) : 0;
          const remaining = Math.max(0, item.price - effective);
          const depVal = deposits[item.id] ?? 0;

          return (
            <article key={item.id} className="goal" data-id={item.id}>
              <header className="goal-head">
                <input
                  className="input input-name"
                  value={item.name}
                  aria-label={isEn ? 'Wishlist item name' : 'Nama incaran'}
                  onChange={(e) => patchItem(item.id, { name: e.target.value })}
                />
                <div className="goal-head-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger btn-delete-wish"
                    onClick={() => removeItem(item.id)}
                  >
                    {translate('wishlist.deleteBtn', lang)}
                  </button>
                </div>
              </header>

              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>{isEn ? 'Item price (Rp)' : 'Harga barang (Rp)'}</label>
                  <MoneyInput
                    className="input-wish-price"
                    value={item.price}
                    onValueChange={(val) => patchItem(item.id, { price: val })}
                  />
                </div>
                <div className="field">
                  <label>{isEn ? 'Initial balance (optional)' : 'Saldo awal (opsional)'}</label>
                  <MoneyInput
                    className="input-wish-saved"
                    value={item.saved}
                    onValueChange={(val) => patchItem(item.id, { saved: val })}
                  />
                </div>
              </div>

              <div className="goal-progress">
                <div style={{ margin: '8px 0' }}>
                  <ProgressBar percent={percent} color="var(--accent)" height={8} />
                </div>
                <span className="muted small goal-progress-meta">
                  {formatIDR(effective)} / {formatIDR(item.price)} ({percent}%)
                  {item.price > 0
                    ? remaining > 0
                      ? isEn
                        ? ` · ${formatIDR(remaining)} remaining`
                        : ` · kurang ${formatIDR(remaining)} lagi`
                      : isEn
                      ? ' · yay enough saved, ready to buy!'
                      : ' · hore udah cukup, tinggal beli!'
                    : ''}
                </span>
                <span className="muted small goal-progress-logged">
                  {logged > 0
                    ? isEn
                      ? `= initial balance ${formatIDR(item.saved)} + recorded deposits ${formatIDR(logged)}`
                      : `= saldo awal ${formatIDR(item.saved)} + setoran tercatat ${formatIDR(logged)}`
                    : ''}
                </span>
              </div>

              <div className="inline-form">
                <MoneyInput
                  className="input-wish-deposit"
                  placeholder={isEn ? 'How much to deposit?' : 'Mau setor berapa?'}
                  value={depVal}
                  onValueChange={(val) => setDeposits((prev) => ({ ...prev, [item.id]: val }))}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-setor"
                  disabled={depVal <= 0}
                  onClick={() => setor(item.id)}
                >
                  {translate('wishlist.depositBtn', lang)}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <button type="button" className="btn btn-ghost btn-add-wish" onClick={addItem}>
        {translate('wishlist.addBtn', lang)}
      </button>
      {state.wishlist.length === 0 && <p className="muted small">{translate('wishlist.empty', lang)}</p>}
    </section>
  );
}
