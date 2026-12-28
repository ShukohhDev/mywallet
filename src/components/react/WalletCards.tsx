import type { CSSProperties } from 'react';
import type { AppState, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import type { UpdateStateFn } from '../../types/ui';
import { formatIDR } from '../../lib/money';
import { isPocketCategory } from '../../lib/allocation';
import { ProgressBar } from './ui/ProgressBar';
import { MoneyInput } from './ui/MoneyInput';

export function WalletCards({
  state,
  derived,
  update,
  lang = 'id',
}: {
  state: AppState;
  derived: DerivedState;
  update?: UpdateStateFn;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  if (state.mode === null || state.allowance <= 0) return null;

  const isManual = state.allocationMode === 'manual';
  const activeCategories = isManual
    ? state.categories.filter((category) => isPocketCategory(category))
    : state.categories.filter((category) => category.ratio > 0);
  if (activeCategories.length === 0) return null;

  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h2>{isEn ? 'Pocket Cards' : 'Kartu Saku'}</h2>
          <span className="muted small">
            {isEn ? 'Allocation vs actual this period' : 'Alokasi vs realisasi periode ini'}
          </span>
        </div>
        <span className={`chip${isManual ? ' chip-manual-mode' : ''}`}>
          {isManual ? (isEn ? 'Manual' : 'Manual') : isEn ? 'Auto' : 'Otomatis'}
        </span>
      </header>
      <div className="wallet-grid">
        {activeCategories.map((category) => {
          const allocated = derived.allocationByCategory[category.id] ?? 0;
          const spent = derived.spentByCategory[category.id] ?? 0;
          const over = allocated > 0 && spent > allocated;
          const percent = allocated > 0 ? Math.min(100, Math.round((spent / allocated) * 100)) : 0;
          const ratioPercent = allocated > 0 ? Math.round((spent / allocated) * 100) : 0;

          return (
            <article
              key={category.id}
              className="wallet"
              style={{ '--wallet-color': category.color } as CSSProperties}
            >
              <header>
                <span className="wallet-dot" />
                <h3>{category.name}</h3>
              </header>
              <p className="wallet-amount">{formatIDR(spent)}</p>
              <p className="muted small">
                {isEn
                  ? `Allocated ${formatIDR(allocated)} · remaining ${formatIDR(Math.max(0, allocated - spent))}`
                  : `Alokasi ${formatIDR(allocated)} · sisa ${formatIDR(Math.max(0, allocated - spent))}`}
              </p>
              {isManual && update && (
                <div className="wallet-manual-input-wrap" style={{ marginTop: 6 }}>
                  <label className="small muted" htmlFor={`wallet-manual-${category.id}`}>
                    {isEn ? 'Pocket budget (Rp)' : 'Isi jatah saku (Rp)'}
                  </label>
                  <MoneyInput
                    id={`wallet-manual-${category.id}`}
                    className="alloc-val-input"
                    style={{ width: '100%', marginTop: 4 }}
                    value={allocated}
                    onValueChange={(val) => {
                      const nextVal = Math.max(0, Math.round(val));
                      update((prev) => ({
                        ...prev,
                        manualAllocations: {
                          ...(prev.manualAllocations ?? {}),
                          [category.id]: nextVal,
                        },
                      }));
                    }}
                  />
                </div>
              )}
              <div style={{ margin: '8px 0' }}>
                <ProgressBar percent={percent} color={category.color} height={8} />
              </div>
              {over ? (
                <span className="badge badge-danger">
                  {isEn ? `Exceeded allocation ${ratioPercent}%` : `Melebihi alokasi ${ratioPercent}%`}
                </span>
              ) : (
                allocated > 0 &&
                spent >= allocated * 0.8 && (
                  <span className="badge badge-warn">
                    {isEn ? `Almost reaching limit (${ratioPercent}%)` : `Hampir mencapai batas (${ratioPercent}%)`}
                  </span>
                )
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
