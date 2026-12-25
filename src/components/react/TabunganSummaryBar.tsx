import type { AppState, Language } from '../../types/finance';
import { formatIDR } from '../../lib/money';
import { END_SAVINGS_WALLET_ID } from '../../lib/state';
import '../../styles/beranda-modern.css';

export interface TabunganSummaryBarProps {
  state: AppState;
  lang: Language;
}

export function TabunganSummaryBar({ state, lang }: TabunganSummaryBarProps) {
  const isEn = lang === 'en';
  const userWallets = state.wallets.filter((w) => w.id !== END_SAVINGS_WALLET_ID);
  const walletTotal = userWallets.reduce((sum, w) => sum + w.balance, 0);
  const historyTotal = (state.endSavingsHistory ?? []).reduce((sum, h) => sum + (h.amount || 0), 0);

  return (
    <section className="bento-wrap" aria-label={isEn ? 'Savings & Wallets Summary' : 'Ringkasan Tabungan & Aset'}>
      <header className="bento-hero">
        <div className="bento-hero-left">
          <div className="bento-hero-eyebrow">
            <span>{isEn ? 'Savings & Wallets' : 'Tabungan & Dompet'}</span>
            <span className="bento-pill bento-pill-ok">
              {userWallets.length} {isEn ? 'wallets' : 'kantong'}
            </span>
          </div>
          <h2 className="bento-hero-title">
            {isEn ? 'Grow Your Savings & Goals' : 'Tabungan & Target Impian'}
          </h2>
          <p className="bento-hero-sub">
            {isEn
              ? 'Track end-of-period savings history, wallets, wishlist items, and seasonal funds.'
              : 'Pantau tabungan akhir periode, riwayat mingguan/bulanan, saldo dompet, dan target impian.'}
          </p>
        </div>
      </header>

      <div className="bento-grid-2">
        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Total Wallet Balances' : 'Total Saldo Dompet'}</p>
            <span className="bento-pill bento-pill-ok">{userWallets.length} {isEn ? 'active' : 'aktif'}</span>
          </div>
          <p className="bento-kpi">{formatIDR(walletTotal)}</p>
          <div className="bento-meta-row">
            <span>{state.goals.length} {isEn ? 'goals' : 'target'}</span>
            <span>{state.wishlist.length} wishlist</span>
          </div>
        </article>

        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'End-of-Period History' : 'Riwayat Akhir Periode'}</p>
            <span className="bento-pill bento-pill-ok">
              {(state.endSavingsHistory ?? []).length} {isEn ? 'periods' : 'periode'}
            </span>
          </div>
          <p className="bento-kpi">{formatIDR(historyTotal)}</p>
          <div className="bento-meta-row">
            <span>{isEn ? 'Current period:' : 'Berjalan:'} <strong>{formatIDR(state.endSavings)}</strong></span>
            <span>{state.seasonal.length} {isEn ? 'seasonal funds' : 'dana musiman'}</span>
          </div>
        </article>
      </div>
    </section>
  );
}
