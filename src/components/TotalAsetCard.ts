import type { AppState, Language } from '../types/finance';
import { translate } from '../lib/i18n';
import { formatIDR } from '../lib/money';
import { loadPrefs, savePrefs } from '../lib/prefs';
import { EYE_OFF, EYE_OPEN } from './icons';

export function renderTotalAsetCard(
  container: HTMLElement | null,
  { state, lang = 'id' }: { state: Pick<AppState, 'wallets' | 'endSavingsHistory'>; lang?: Language },
): void {
  if (!container) return;
  let visible = loadPrefs().asetVisible ?? true;

  function render(): void {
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

    container!.innerHTML = `
      <section class="card aset-card" aria-label="${titleText}">
        <header class="card-head">
          <div>
            <h2>${titleText}</h2>
            <p class="aset-total">${visible ? formatIDR(total) : 'Rp ••••••'}</p>
          </div>
          <button
            type="button"
            class="btn btn-ghost btn-sm aset-eye"
            aria-label="${visible ? hideText : showText}"
            title="${visible ? hideText : showText}"
          >
            ${visible ? EYE_OPEN : EYE_OFF}
          </button>
        </header>
        <p class="muted small" style="margin: 0;">
          ${total > 0 ? walletsText : emptyText}
        </p>
      </section>
    `;

    container!.querySelector('.aset-eye')?.addEventListener('click', () => {
      visible = !visible;
      savePrefs({ asetVisible: visible });
      render();
    });
  }

  render();
}
