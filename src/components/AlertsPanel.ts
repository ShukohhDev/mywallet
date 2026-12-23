import type { Language } from '../types/finance';
import type { AlertItem } from '../lib/alerts';
import { escapeHtml } from '../lib/dom';

export function renderAlertsPanel(
  container: HTMLElement | null,
  { alerts = [], lang = 'id' }: { alerts?: AlertItem[]; lang?: Language },
): void {
  if (!container) return;
  const isEn = lang === 'en';
  const dismissed: string[] = [];

  function render(): void {
    const visible = alerts.filter((alert) => !dismissed.includes(alert.id));
    if (visible.length === 0) {
      container!.innerHTML = '';
      return;
    }

    container!.innerHTML = `
      <section class="card alert-card">
        <header class="card-head">
          <h2>${isEn ? 'Alerts' : 'Peringatan'}</h2>
          <span class="muted small">
            ${isEn ? 'calculated automatically from allocation & remaining funds' : 'dihitung otomatis dari alokasi & sisa uang'}
          </span>
        </header>
        <ul class="alert-list">
          ${visible
            .map(
              (alert) => `
            <li class="alert alert-${alert.tone}">
              <span class="alert-icon" aria-hidden="true">!</span>
              <span class="alert-text">${escapeHtml(alert.text)}</span>
              <button
                type="button"
                class="alert-dismiss"
                data-id="${escapeHtml(alert.id)}"
                aria-label="${isEn ? `Dismiss alert ${escapeHtml(alert.id)}` : `Tutup peringatan ${escapeHtml(alert.id)}`}"
              >
                ×
              </button>
            </li>
          `,
            )
            .join('')}
        </ul>
      </section>
    `;

    container!.querySelectorAll<HTMLButtonElement>('.alert-dismiss').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.id) dismissed.push(btn.dataset.id);
        render();
      });
    });
  }

  render();
}
