import type { Language } from '../types/finance';
import { escapeHtml } from '../lib/dom';
import { NAV_SVG_ICONS } from './icons';

export interface NavItem {
  id: string;
  label: string;
}

export function renderSectionNav(
  container: HTMLElement | null,
  {
    items,
    openId,
    onOpen,
    extraActionsHtml = '',
    isSticky = false,
    lang = 'id',
  }: {
    items: NavItem[];
    openId: string;
    onOpen?: (id: string) => void;
    extraActionsHtml?: string;
    isSticky?: boolean;
    isStickyDesktop?: boolean;
    lang?: Language;
  },
): void {
  if (!container) return;
  const isEn = lang === 'en';
  const iconsMap = NAV_SVG_ICONS as Record<string, string>;

  const chipsHtml = items
    .map((item) => {
      const isActive = openId === item.id;
      const icon = iconsMap[item.id]
        ? `<span class="nav-chip-icon" aria-hidden="true">${iconsMap[item.id]}</span>`
        : '';
      return `
      <button
        type="button"
        class="nav-chip${isActive ? ' nav-chip-on' : ''}"
        data-id="${escapeHtml(item.id)}"
        aria-expanded="${isActive}"
        title="${escapeHtml(item.label)}"
      >
        ${icon}
        <span>${escapeHtml(item.label)}</span>
      </button>
    `;
    })
    .join('');

  const itemsEl = container.querySelector('.section-nav-items');
  const prevScrollLeft = itemsEl ? itemsEl.scrollLeft : 0;

  container.innerHTML = `
    <nav class="section-nav${isSticky ? ' section-nav-sticky' : ''}" aria-label="${isEn ? 'Panel navigation' : 'Navigasi panel'}">
      <div class="section-nav-items">
        ${chipsHtml}
      </div>
      ${extraActionsHtml ? `<div class="section-nav-actions">${extraActionsHtml}</div>` : ''}
    </nav>
  `;

  const newItemsEl = container.querySelector('.section-nav-items');
  if (newItemsEl && prevScrollLeft > 0) {
    newItemsEl.scrollLeft = prevScrollLeft;
  }

  container.querySelectorAll<HTMLButtonElement>('.nav-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.id) onOpen?.(btn.dataset.id);
    });
  });
}
