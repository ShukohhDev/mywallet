import { useState } from 'react';
import type { AppState, Language } from '../../types/finance';
import type { NotifyFn, UpdateStateFn } from '../../types/ui';
import { formatIDR, todayISO } from '../../lib/money';
import { uid } from '../../lib/id';
import { CartIcon, CloseIcon } from './icons';
import { MoneyInput } from './ui/MoneyInput';

const QUICK_SUGGESTIONS = [
  'Beras',
  'Minyak Goreng',
  'Telur',
  'Sayur & Bumbu',
  'Sabun Cuci',
  'Kopi & Teh',
  'Camilan',
];

function ChecklistIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}

export interface ShoppingListCardProps {
  state: AppState;
  update: UpdateStateFn;
  notify?: NotifyFn;
  lang?: Language;
}

export function ShoppingListCard({ state, update, notify, lang = 'id' }: ShoppingListCardProps) {
  const isEn = lang === 'en';
  const allocatedCategories = state.categories.filter((c) => c.ratio > 0 && !c.off);
  const categories = allocatedCategories.length > 0 ? allocatedCategories : state.categories;

  const [name, setName] = useState('');
  const [estimatedPrice, setEstimatedPrice] = useState(0);
  const [filterTab, setFilterTab] = useState<'all' | 'pending' | 'checked'>('all');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? 'makan');

  const shoppingList = state.shoppingList ?? [];
  const pendingCount = shoppingList.filter((item) => !item.checked).length;
  const checkedCount = shoppingList.filter((item) => item.checked).length;

  const filteredItems = shoppingList.filter((item) => {
    if (filterTab === 'pending') return !item.checked;
    if (filterTab === 'checked') return item.checked;
    return true;
  });

  const categoryMap = new Map(state.categories.map((cat) => [cat.id, cat.name]));

  function addItem(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const newItem = { id: uid('item'), name: trimmed, estimatedPrice, checked: false, categoryId };
    update((s) => ({ ...s, shoppingList: [...(s.shoppingList ?? []), newItem] }));
    setName('');
    setEstimatedPrice(0);
  }

  function toggleItem(id: string, checked: boolean) {
    update((s) => ({
      ...s,
      shoppingList: (s.shoppingList ?? []).map((it) => (it.id === id ? { ...it, checked } : it)),
    }));
  }

  function removeItem(id: string) {
    const itemToDelete = shoppingList.find((it) => it.id === id);
    if (!itemToDelete) return;
    update((s) => ({
      ...s,
      shoppingList: (s.shoppingList ?? []).filter((it) => it.id !== id),
    }));
    notify?.(
      isEn ? `Item "${itemToDelete.name}" deleted.` : `Barang "${itemToDelete.name}" dihapus.`,
      {
        undo: () =>
          update((s) => ({ ...s, shoppingList: [...(s.shoppingList ?? []), itemToDelete] })),
      },
    );
  }

  function checkout() {
    const checkedItems = shoppingList.filter((it) => it.checked);
    if (checkedItems.length === 0) return;

    const newExpenses = checkedItems.map((it) => ({
      id: uid('exp'),
      amount: it.estimatedPrice > 0 ? it.estimatedPrice : 0,
      note: `Belanja: ${it.name}`,
      categoryId: it.categoryId || 'makan',
      date: todayISO(),
    }));

    update((s) => ({
      ...s,
      expenses: [...newExpenses, ...s.expenses],
      shoppingList: (s.shoppingList ?? []).filter((it) => !it.checked),
    }));

    notify?.(
      isEn
        ? `Successfully logged ${checkedItems.length} shopping items to expenses!`
        : `Berhasil mencatat belanjaan ke pengeluaran! (${checkedItems.length} barang)`,
      {
        undo: () => {
          const newIds = new Set(newExpenses.map((e) => e.id));
          update((s) => ({
            ...s,
            expenses: s.expenses.filter((e) => !newIds.has(e.id)),
            shoppingList: [...(s.shoppingList ?? []), ...checkedItems],
          }));
        },
      },
    );
  }

  return (
    <section
      className="card shopping-list-card"
      aria-label={isEn ? 'Shopping Planner' : 'Daftar Rencana Belanja'}
    >
      <header
        className="card-head"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}
      >
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <CartIcon />
            <span>{isEn ? 'Shopping Planner' : 'Daftar Rencana Belanja'}</span>
          </h2>
          <p className="muted small" style={{ margin: '4px 0 0' }}>
            {isEn
              ? 'Plan groceries, tick items off, and log them directly to expenses.'
              : 'Catat rencana belanja, centang saat beli, lalu langsung bukukan ke pengeluaran.'}
          </p>
        </div>
        <div className="shopping-badges" style={{ display: 'flex', gap: 6 }}>
          <span className="badge" style={{ fontSize: '0.75rem' }}>
            {pendingCount} {isEn ? 'pending' : 'belum dibeli'}
          </span>
          <span className="badge badge-accent" style={{ fontSize: '0.75rem' }}>
            {checkedCount} {isEn ? 'in cart' : 'di keranjang'}
          </span>
        </div>
      </header>

      <form
        className="shopping-add-form"
        style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}
        onSubmit={addItem}
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            id="shopping-name-input"
            className="input"
            type="text"
            placeholder={isEn ? 'Item name (e.g. Eggs 1kg)...' : 'Nama barang (mis. Telur 1kg)...'}
            value={name}
            style={{ flex: 2, minWidth: 160 }}
            onChange={(e) => setName(e.target.value)}
          />
          <MoneyInput
            id="shopping-price-input"
            placeholder={isEn ? 'Est. price' : 'Perkiraan harga'}
            value={estimatedPrice}
            onValueChange={setEstimatedPrice}
            style={{ flex: 1, minWidth: 100 }}
          />
          <select
            id="shopping-cat-select"
            className="input"
            style={{ flex: 1, minWidth: 120 }}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <button
            id="shopping-add-btn"
            type="submit"
            className="btn btn-primary"
            disabled={!name.trim()}
            style={{ whiteSpace: 'nowrap' }}
          >
            {isEn ? '+ Add' : '+ Tambah'}
          </button>
        </div>

        <div
          className="quick-suggestions-bar"
          style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}
        >
          <span className="muted small" style={{ fontSize: '0.75rem' }}>
            {isEn ? 'Quick pick:' : 'Pilihan cepat:'}
          </span>
          {QUICK_SUGGESTIONS.map((item) => (
            <button
              key={item}
              type="button"
              className="chip-suggestion"
              onClick={() => setName(item)}
            >
              + {item}
            </button>
          ))}
        </div>
      </form>

      <div
        className="shopping-list-toolbar"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}
      >
        <div className="filter-tabs" style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className={`btn btn-ghost btn-sm filter-tab${filterTab === 'all' ? ' btn-active' : ''}`}
            onClick={() => setFilterTab('all')}
          >
            {isEn ? 'All' : 'Semua'} ({shoppingList.length})
          </button>
          <button
            type="button"
            className={`btn btn-ghost btn-sm filter-tab${filterTab === 'pending' ? ' btn-active' : ''}`}
            onClick={() => setFilterTab('pending')}
          >
            {isEn ? 'Pending' : 'Belum'} ({pendingCount})
          </button>
          <button
            type="button"
            className={`btn btn-ghost btn-sm filter-tab${filterTab === 'checked' ? ' btn-active' : ''}`}
            onClick={() => setFilterTab('checked')}
          >
            {isEn ? 'In Cart' : 'Selesai'} ({checkedCount})
          </button>
        </div>
        {checkedCount > 0 && (
          <button
            id="shopping-checkout-button"
            type="button"
            className="btn btn-sm btn-accent"
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={checkout}
          >
            <ChecklistIcon />
            <span>
              {isEn
                ? `Log ${checkedCount} items to Expenses`
                : `Catat ${checkedCount} Belanjaan ke Pengeluaran`}
            </span>
          </button>
        )}
      </div>

      <div className="shopping-items-container">
        {filteredItems.length === 0 ? (
          <div className="empty muted small" style={{ textAlign: 'center', padding: '24px 0' }}>
            {isEn ? 'Shopping list is currently empty.' : 'Daftar belanja masih kosong'}
          </div>
        ) : (
          <ul
            className="shopping-item-list"
            style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            {filteredItems.map((item) => (
              <li
                key={item.id}
                className={`shopping-item${item.checked ? ' item-checked' : ''}`}
                data-id={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  borderRadius: 8,
                  background: 'var(--bg-surface-soft, rgba(0,0,0,0.03))',
                }}
              >
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    className="shopping-check"
                    checked={item.checked}
                    onChange={(e) => toggleItem(item.id, e.target.checked)}
                  />
                  <span
                    className="item-name"
                    style={item.checked ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}
                  >
                    {item.name}
                  </span>
                  <span
                    className="muted small item-cat"
                    style={{ fontSize: '0.75rem', background: 'var(--border-color)', padding: '2px 6px', borderRadius: 4 }}
                  >
                    {categoryMap.get(item.categoryId ?? '') || item.categoryId || ''}
                  </span>
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {item.estimatedPrice > 0 && (
                    <strong className="item-price" style={{ fontSize: '0.85rem' }}>
                      {formatIDR(item.estimatedPrice)}
                    </strong>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger shopping-delete-btn"
                    aria-label={isEn ? 'Delete item' : 'Hapus barang'}
                    style={{ padding: '2px 6px' }}
                    onClick={() => removeItem(item.id)}
                  >
                    <CloseIcon />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
