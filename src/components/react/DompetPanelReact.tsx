import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import type { AppState, Language, Wallet } from '../../types/finance';
import type { UpdateStateFn } from '../../types/ui';
import { formatIDR } from '../../lib/money';
import { loadPrefs, savePrefs } from '../../lib/prefs';
import { onRateUpdate, refreshUsdRate } from '../../lib/rates';
import { uid } from '../../lib/id';
import { END_SAVINGS_WALLET_ID } from '../../lib/state';

function formatUSD(value: number): string {
  return `$${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function formatRateAt(at: string, isEn: boolean): string {
  const stamp = Date.parse(at);
  if (!Number.isFinite(stamp)) return '';
  return new Date(stamp).toLocaleDateString(isEn ? 'en-US' : 'id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export interface DompetPanelReactProps {
  state: AppState;
  update?: UpdateStateFn;
  lang: Language;
}

export function DompetPanelReact({ state, update, lang }: DompetPanelReactProps) {
  const isEn = lang === 'en';
  const [currency, setCurrency] = useState<'idr' | 'usd'>(() => loadPrefs().walletCurrency || 'idr');
  const [rateInfo, setRateInfo] = useState(() => {
    const p = loadPrefs();
    return { rate: p.usdRate, at: p.usdRateAt };
  });

  useEffect(() => {
    return onRateUpdate(() => {
      const prefs = loadPrefs();
      setRateInfo({ rate: prefs.usdRate, at: prefs.usdRateAt });
    });
  }, []);

  const userWallets: Wallet[] = state.wallets.filter((w) => w.id !== END_SAVINGS_WALLET_ID);
  const totalIDR = userWallets.reduce((sum, w) => sum + (Number.isFinite(w.balance) ? w.balance : 0), 0);
  const displayTotal = currency === 'usd' ? formatUSD(totalIDR / Math.max(1, rateInfo.rate)) : formatIDR(totalIDR);

  function pickCurrency(next: 'idr' | 'usd') {
    flushSync(() => {
      setCurrency(next);
    });
    savePrefs({ walletCurrency: next });
    if (next === 'usd') void refreshUsdRate();
  }

  function addWallet() {
    update?.((s) => ({
      ...s,
      wallets: [
        ...s.wallets,
        {
          id: uid('wallet'),
          name: isEn ? `Wallet ${s.wallets.length + 1}` : `Dompet ${s.wallets.length + 1}`,
          balance: 0,
        },
      ],
    }));
  }

  function editWallet(id: string, patch: Partial<Pick<Wallet, 'name' | 'balance'>>) {
    update?.((s) => ({
      ...s,
      wallets: s.wallets.map((w) =>
        w.id === id
          ? { ...w, ...patch, balance: patch.balance !== undefined ? Math.max(0, patch.balance) : w.balance }
          : w,
      ),
    }));
  }

  function removeWallet(id: string) {
    if (id === END_SAVINGS_WALLET_ID) return;
    update?.((s) => ({
      ...s,
      wallets: s.wallets.filter((w) => w.id !== id),
      endSavingsTargetWalletId:
        s.endSavingsTargetWalletId === id ? END_SAVINGS_WALLET_ID : s.endSavingsTargetWalletId,
    }));
  }

  return (
    <section className="card dompet-panel" aria-label={isEn ? 'Wallets & E-wallets' : 'Dompet & E-wallet'}>
      <header className="card-head">
        <h2>{isEn ? 'Wallets & E-wallets' : 'Dompet & E-wallet'}</h2>
        <div className="nav-chips" style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className={`nav-chip${currency === 'idr' ? ' nav-chip-on' : ''}`}
            onClick={() => pickCurrency('idr')}
          >
            Rp
          </button>
          <button
            type="button"
            className={`nav-chip${currency === 'usd' ? ' nav-chip-on' : ''}`}
            onClick={() => pickCurrency('usd')}
          >
            USD
          </button>
        </div>
      </header>

      <div style={{ marginBottom: 14 }}>
        <p className="muted small" style={{ margin: '0 0 4px' }}>
          {isEn ? 'Total assets' : 'Total aset'}
        </p>
        <p className="aset-total wallet-total-value" style={{ margin: 0 }}>{displayTotal}</p>
        {currency === 'usd' && (
          <p className="muted small dompet-rate" data-testid="rate-note" style={{ margin: '4px 0 0' }}>
            1 USD = {formatIDR(rateInfo.rate)}
            {rateInfo.at ? ` (${formatRateAt(rateInfo.at, isEn)})` : ''}
          </p>
        )}
      </div>

      <div className="wallet-list" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {userWallets.map((wallet) => (
          <div
            key={wallet.id}
            className="ob-row wallet-row"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 140px auto',
              gap: 8,
              alignItems: 'center',
            }}
          >
            <input
              id={`w-name-${wallet.id}`}
              type="text"
              className="input"
              aria-label={isEn ? 'Wallet name' : 'Nama dompet'}
              value={wallet.name}
              onChange={(e) => editWallet(wallet.id, { name: e.target.value })}
            />
            <input
              id={`w-bal-${wallet.id}`}
              type="text"
              inputMode="numeric"
              className="input input-money"
              aria-label={isEn ? 'Wallet balance' : 'Saldo dompet'}
              value={wallet.balance > 0 ? wallet.balance.toLocaleString('id-ID') : ''}
              placeholder="0"
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                editWallet(wallet.id, { balance: digits ? Number(digits) : 0 });
              }}
            />
            <button
              type="button"
              className="btn btn-danger btn-sm"
              aria-label={isEn ? `Delete ${wallet.name}` : `Hapus ${wallet.name}`}
              onClick={() => removeWallet(wallet.id)}
            >
              {isEn ? 'Delete' : 'Hapus'}
            </button>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 14 }}>
        <button type="button" className="btn btn-sm btn-primary btn-add-wallet" onClick={addWallet}>
          {isEn ? '+ Add wallet' : '+ Tambah dompet'}
        </button>
      </div>
    </section>
  );
}
