import { useState } from 'react';
import type { AppState, Language } from '../../types/finance';
import { translate } from '../../lib/i18n';
import { formatIDR } from '../../lib/money';
import { loadPrefs, savePrefs } from '../../lib/prefs';
import { EyeOffIcon, EyeOpenIcon } from './icons';

export function TotalAsetCard({
  state,
  lang = 'id',
}: {
  state: Pick<AppState, 'wallets' | 'endSavingsHistory'>;
  lang?: Language;
}) {
  const [visible, setVisible] = useState<boolean>(() => loadPrefs().asetVisible ?? true);

  const historyTotal = Array.isArray(state.endSavingsHistory)
    ? state.endSavingsHistory.reduce((sum, h) => sum + (h.amount || 0), 0)
    : 0;
  const total = state.wallets.reduce((sum, wallet) => sum + wallet.balance, 0) + historyTotal;
  const titleText = translate('aset.title', lang);
  const emptyText = translate('aset.empty', lang);
  const userWalletsCount = state.wallets.filter((w) => w.id !== 'end-savings').length;
  const walletsText = translate('aset.walletsPrefix', lang, { count: userWalletsCount });
  const hideText = translate('aset.hide', lang);
  const showText = translate('aset.show', lang);

  return (
    <section className="card aset-card" aria-label={titleText}>
      <header className="card-head">
        <div>
          <h2>{titleText}</h2>
          <p className="aset-total">{visible ? formatIDR(total) : 'Rp ••••••'}</p>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm aset-eye"
          aria-label={visible ? hideText : showText}
          title={visible ? hideText : showText}
          onClick={() => {
            const next = !visible;
            setVisible(next);
            savePrefs({ asetVisible: next });
          }}
        >
          {visible ? <EyeOpenIcon /> : <EyeOffIcon />}
        </button>
      </header>
      <p className="muted small" style={{ margin: 0 }}>
        {total > 0 ? walletsText : emptyText}
      </p>
    </section>
  );
}
