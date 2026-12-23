/**
 * End of Period Savings Pot Card & History (Pure Vanilla JS)
 */
import { formatIDR } from '../lib/money.js';
import { END_SAVINGS_WALLET_ID } from '../lib/state.js';
import { appendActivity } from '../lib/activity.js';
import { translate } from '../lib/i18n.js';
import { escapeHtml } from '../lib/dom.js';
import { bindMoneyInput } from './MoneyInput.js';

export function renderEndSavingsCard(container, { state, getState, update, notify, lang = 'id' }) {
  if (!container) return;
  const isEn = lang === 'en';

  let currentState = state;
  function getCurrentState() {
    return getState ? getState() : currentState;
  }

  let isTransferOpen = Boolean(container._tfOpen);
  let transferDestId = container._tfDest || '';
  let transferAmount = container._tfAmt || 0;
  let historyFilter = container._eshFilter || 'all';

  function render() {
    const s = getCurrentState() || {};
    const wallets = Array.isArray(s.wallets) ? s.wallets : [];
    const userWallets = wallets.filter((w) => w && w.id !== END_SAVINGS_WALLET_ID);
    const history = Array.isArray(s.endSavingsHistory) ? s.endSavingsHistory : [];
    const filteredHistory = history.filter((item) => historyFilter === 'all' || item.mode === historyFilter);
    const totalAccumulated = history.reduce((sum, item) => sum + (item.amount || 0), 0);
    const lastHistory = history[0];

    let section = container.querySelector('.end-savings-card');
    if (!section) {
      section = document.createElement('section');
      section.className = 'card aset-card end-savings-card';
      section.setAttribute('aria-label', 'Tabungan akhir periode');
      container.appendChild(section);
    }

    section.innerHTML = `
      <header class="card-head">
        <h2>${translate('endsavings.title', lang)}</h2>
        <span class="badge badge-accent" style="font-size: 0.75rem; padding: 4px 8px;">
          ${isEn ? 'Current Period' : 'Periode Berjalan'}
        </span>
      </header>
      <p class="aset-total">${formatIDR(s.endSavings)}</p>

      <p class="muted small" style="margin-top: 10px; line-height: 1.5;">
        ${s.endSavings > 0
          ? (isEn ? 'Leftover budget for the current period. When the period changes, it is archived into history below and resets to Rp 0.' : 'Sisa bersih uang jajan untuk periode berjalan. Saat periode berganti, saldo otomatis diarsipkan ke riwayat di bawah lalu direset ke Rp 0.')
          : (isEn ? 'No leftover yet. Leftovers are archived into history below when the period changes.' : 'Belum ada sisa. Saat periode berganti, sisa bersih uang jajan otomatis dicatat ke riwayat di bawah.')}
        ${lastHistory && lastHistory.amount > 0 ? `<br><span class="last-swept-note">${isEn ? 'Previous period saved:' : 'Sisa periode lalu:'} <strong>${formatIDR(lastHistory.amount)}</strong></span>` : ''}
      </p>

      ${
        update && s.endSavings > 0 && userWallets.length > 0
          ? `<div class="end-savings-actions" style="margin-top: 14px;">
              ${
                !isTransferOpen
                  ? `<button
                      type="button"
                      class="btn btn-sm btn-ghost btn-transfer-savings"
                      style="width: 100%;"
                    >${translate('endsavings.btnOpenTransfer', lang)}</button>`
                  : `<div
                      class="transfer-form-card"
                      style="background: var(--surface-muted, rgba(0, 0, 0, 0.03)); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px; margin-top: 8px;"
                    >
                      <h4 style="margin: 0 0 10px 0; font-size: 0.9rem;">${translate('endsavings.transferTitle', lang)}</h4>
                      <div style="margin-bottom: 10px;">
                        <label for="tf-dest-wallet" class="label small" style="display: block; margin-bottom: 4px;">
                          ${translate('endsavings.chooseDest', lang)}
                        </label>
                        <select
                          id="tf-dest-wallet"
                          class="input input-sm"
                          style="width: 100%;"
                        >
                          ${userWallets.map((w) => `
                            <option value="${escapeHtml(w.id)}"${(transferDestId || userWallets[0]?.id) === w.id ? ' selected' : ''}>
                              ${escapeHtml(w.name)} (${formatIDR(w.balance)})
                            </option>
                          `).join('')}
                        </select>
                      </div>

                      <div style="margin-bottom: 12px;">
                        <label for="tf-end-savings-amt" class="label small" style="display: block; margin-bottom: 4px;">
                          ${translate('endsavings.amountLabel', lang)}
                        </label>
                        <div style="display: flex; gap: 6px; align-items: center;">
                          <div style="flex: 1;">
                            <input
                              id="tf-end-savings-amt"
                              class="input input-money"
                              type="text"
                              inputmode="numeric"
                              value="${transferAmount > 0 ? transferAmount.toLocaleString('id-ID') : ''}"
                            />
                          </div>
                          <button
                            type="button"
                            class="btn btn-sm btn-ghost btn-all-amt"
                            title="${isEn ? 'Transfer full amount' : 'Pindahkan seluruh saldo'}"
                          >${translate('endsavings.allBtn', lang)}</button>
                        </div>
                      </div>

                      <div style="display: flex; gap: 8px; justify-content: flex-end;">
                        <button
                          type="button"
                          class="btn btn-sm btn-ghost btn-cancel-transfer"
                        >${translate('endsavings.cancelBtn', lang)}</button>
                        <button
                          type="button"
                          class="btn btn-sm btn-primary btn-confirm-transfer"
                        >${translate('endsavings.confirmBtn', lang)}</button>
                      </div>
                    </div>`
              }
            </div>`
          : ''
      }
    `;

    let historySection = container.querySelector('.end-savings-history-card');
    if (!historySection) {
      historySection = document.createElement('section');
      historySection.className = 'card end-savings-history-card';
      historySection.style.marginTop = '16px';
      historySection.setAttribute('aria-label', translate('endsavings.historyTitle', lang));
      container.appendChild(historySection);
    }

    historySection.innerHTML = `
      <header class="card-head" style="margin-bottom: 12px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px;">
        <div>
          <h3 style="margin: 0; font-size: 1.05rem;">${translate('endsavings.historyTitle', lang)}</h3>
        </div>
        <div class="nav-chips" style="display: flex; gap: 4px;">
          <button
            type="button"
            class="nav-chip btn-esh-filter${historyFilter === 'all' ? ' nav-chip-on' : ''}"
            data-filter="all"
          >${translate('endsavings.filterAll', lang)}</button>
          <button
            type="button"
            class="nav-chip btn-esh-filter${historyFilter === 'week' ? ' nav-chip-on' : ''}"
            data-filter="week"
          >${translate('endsavings.filterWeek', lang)}</button>
          <button
            type="button"
            class="nav-chip btn-esh-filter${historyFilter === 'month' ? ' nav-chip-on' : ''}"
            data-filter="month"
          >${translate('endsavings.filterMonth', lang)}</button>
        </div>
      </header>

      <div style="padding: 10px 14px; background: var(--surface-2); border-radius: var(--radius-sm); margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
        <span class="muted small">${translate('endsavings.totalAccumulated', lang)}</span>
        <strong style="color: var(--ok); font-size: 1.05rem;">${formatIDR(totalAccumulated)}</strong>
      </div>

      ${
        filteredHistory.length === 0
          ? `<div class="empty-state" style="padding: 24px; text-align: center; border: 1px dashed var(--border); border-radius: var(--radius-sm);">
              <p class="muted small" style="margin: 0;">${translate('endsavings.emptyHistory', lang)}</p>
            </div>`
          : `<div class="end-savings-history-list" style="display: flex; flex-direction: column; gap: 8px; max-height: 380px; overflow-y: auto;">
              ${filteredHistory.map((item) => `
                <article class="history-item-row" style="display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; background: var(--surface-2); border-radius: var(--radius-sm); border: 1px solid var(--border-soft, var(--border));">
                  <div>
                    <div style="display: flex; align-items: center; gap: 6px;">
                      <strong style="font-size: 0.88rem;">${escapeHtml(item.periodLabel || (item.mode === 'week' ? (isEn ? 'Weekly Period' : 'Periode Mingguan') : (isEn ? 'Monthly Period' : 'Periode Bulanan')))}</strong>
                      <span class="chip" style="font-size: 0.68rem; padding: 1px 6px;">${item.mode === 'week' ? (isEn ? 'Week' : 'Minggu') : (isEn ? 'Month' : 'Bulan')}</span>
                    </div>
                    ${item.date ? `<span class="muted small" style="font-size: 0.75rem; display: block; margin-top: 2px;">${escapeHtml(item.date)}</span>` : ''}
                  </div>
                  <strong style="color: var(--ok); font-size: 0.95rem; white-space: nowrap;">+ ${formatIDR(item.amount)}</strong>
                </article>
              `).join('')}
            </div>`
      }
    `;

    bindEvents(container);
  }

  function bindEvents(root) {
    if (!root) return;
    const s = getCurrentState() || {};
    const wallets = Array.isArray(s.wallets) ? s.wallets : [];
    const userWallets = wallets.filter((w) => w && w.id !== END_SAVINGS_WALLET_ID);

    // History filter buttons
    root.querySelectorAll('.btn-esh-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        historyFilter = btn.getAttribute('data-filter') || 'all';
        container._eshFilter = historyFilter;
        render();
      });
    });

    root.querySelector('.btn-transfer-savings')?.addEventListener('click', () => {
      isTransferOpen = true;
      container._tfOpen = true;
      const cur = getCurrentState();
      transferAmount = cur.endSavings;
      container._tfAmt = transferAmount;
      if (!transferDestId && userWallets.length > 0) {
        transferDestId = userWallets[0].id;
        container._tfDest = transferDestId;
      }
      render();
    });

    root.querySelector('#tf-dest-wallet')?.addEventListener('change', (e) => {
      transferDestId = e.target.value;
      container._tfDest = transferDestId;
    });

    const amtInput = root.querySelector('#tf-end-savings-amt');
    if (amtInput) {
      bindMoneyInput(amtInput, (val) => {
        transferAmount = val;
        container._tfAmt = val;
      });
    }

    root.querySelector('.btn-all-amt')?.addEventListener('click', () => {
      const cur = getCurrentState();
      transferAmount = cur.endSavings;
      container._tfAmt = transferAmount;
      render();
    });

    root.querySelector('.btn-cancel-transfer')?.addEventListener('click', () => {
      isTransferOpen = false;
      container._tfOpen = false;
      render();
    });

    root.querySelector('.btn-confirm-transfer')?.addEventListener('click', () => {
      const cur = getCurrentState();
      if (transferAmount <= 0) {
        notify?.(isEn ? 'Enter an amount greater than Rp 0.' : 'Masukkan nominal pemindahan di atas Rp 0.', { error: true });
        return;
      }
      if (transferAmount > cur.endSavings) {
        notify?.(isEn ? 'Transfer amount exceeds End-of-Period Savings balance.' : 'Nominal pemindahan melebihi saldo Tabungan Akhir Periode.', { error: true });
        return;
      }
      const dest = userWallets.find((w) => w.id === (transferDestId || userWallets[0]?.id));
      if (!dest) {
        notify?.(isEn ? 'Select a destination wallet first.' : 'Pilih dompet tujuan pemindahan terlebih dahulu.', { error: true });
        return;
      }

      update((prev) => {
        const nextEndSavings = Math.max(0, prev.endSavings - transferAmount);
        const nextWallets = prev.wallets.map((w) => {
          if (w.id === END_SAVINGS_WALLET_ID) {
            return { ...w, balance: Math.max(0, w.balance - transferAmount) };
          }
          if (w.id === dest.id) {
            return { ...w, balance: w.balance + transferAmount };
          }
          return w;
        });
        const updatedState = appendActivity(
          prev,
          'pemasukan',
          isEn
            ? `Transferred End-of-Period Savings ${formatIDR(transferAmount)} to ${dest.name}`
            : `Memindahkan saldo Tabungan Akhir Periode ${formatIDR(transferAmount)} ke ${dest.name}`
        );
        const next = {
          ...updatedState,
          endSavings: nextEndSavings,
          wallets: nextWallets,
        };
        currentState = next;
        return next;
      });
      notify?.(isEn ? `Successfully transferred ${formatIDR(transferAmount)} to ${dest.name}.` : `Berhasil memindahkan ${formatIDR(transferAmount)} ke ${dest.name}.`);
      isTransferOpen = false;
      container._tfOpen = false;
      transferAmount = 0;
      container._tfAmt = 0;
      render();
    });
  }

  render();

  return {
    update(nextState) {
      currentState = nextState;
      render();
    },
  };
}
