import type { CSSProperties } from 'react';
import type { AppState, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import { formatIDR } from '../../lib/money';
import { roundTo500 } from '../../lib/allocation';
import { ProgressBar } from './ui/ProgressBar';

export function WalletCards({
  state,
  derived,
  lang = 'id',
}: {
  state: AppState;
  derived: DerivedState;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  if (state.mode === null || state.allowance <= 0) return null;

  const activeCategories = state.categories.filter((category) => category.ratio > 0);
  if (activeCategories.length === 0) return null;

  return (
    <section className="card">
      <header className="card-head">
        <h2>{isEn ? 'Pocket Cards' : 'Kartu Saku'}</h2>
        <span className="muted small">
          {isEn ? 'Allocation vs actual this period' : 'Alokasi vs realisasi periode ini'}
        </span>
      </header>
      <div className="wallet-grid">
        {activeCategories.map((category) => {
          const allocated = roundTo500(state.allowance * category.ratio);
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
              <div style={{ margin: '8px 0' }}>
                <ProgressBar percent={percent} color={category.color} height={8} />
              </div>
              {over ? (
                <span className="badge badge-danger">
                  {isEn ? `Exceeded allocation ${ratioPercent}%` : `Melebihi alokasi ${ratioPercent}%`}
                </span>
              ) : (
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
