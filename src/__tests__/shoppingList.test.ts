// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { ShoppingListCard, type ShoppingListCardProps } from '../components/react/ShoppingListCard';
import { initialState } from '../lib/state.js';
import type { AppState } from '../types/finance';

let container: HTMLDivElement;
let root: Root;

const renderCard = (props: ShoppingListCardProps) => {
  flushSync(() => {
    root.render(createElement(ShoppingListCard, props));
  });
};

const setValue = (selector: string, value: string) => {
  const input = container.querySelector<HTMLInputElement>(selector);
  if (!input) throw new Error(`elemen ${selector} tidak ditemukan`);
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return input;
};

const click = (selector: string) => {
  const element = container.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`elemen ${selector} tidak ditemukan`);
  flushSync(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
};

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  root.unmount();
  container.remove();
});

describe('ShoppingListCard component', () => {
  it('menampilkan form, daftar kosong, dan menambah barang baru', () => {
    let state: AppState = {
      ...initialState(),
      shoppingList: [],
    };
    const update = vi.fn((fn: (prev: AppState) => AppState) => {
      state = fn(state);
    });
    const notify = vi.fn();

    renderCard({ state, update, notify });

    expect(container.textContent).toContain('Daftar Rencana Belanja');
    expect(container.textContent).toContain('Daftar belanja masih kosong');

    const addBtn = container.querySelector<HTMLButtonElement>('#shopping-add-btn')!;
    expect(addBtn.disabled).toBe(true);

    flushSync(() => {
      setValue('#shopping-name-input', 'Beras Pandan Wangi');
    });
    expect(addBtn.disabled).toBe(false);

    click('#shopping-add-btn');

    expect(update).toHaveBeenCalledTimes(1);
    expect(state.shoppingList).toHaveLength(1);
    expect(state.shoppingList[0]?.name).toBe('Beras Pandan Wangi');
    expect(state.shoppingList[0]?.checked).toBe(false);

    renderCard({ state, update, notify });
    expect(container.textContent).toContain('Beras Pandan Wangi');
    expect(container.textContent).toContain('1 belum dibeli');
  });

  it('menceklis barang, memfilter tab, dan mencatat ke pengeluaran dengan satu tombol', () => {
    let state: AppState = {
      ...initialState(),
      shoppingList: [
        { id: 'item-1', name: 'Telur Ayam 1kg', estimatedPrice: 30000, checked: false, categoryId: 'makan' },
        { id: 'item-2', name: 'Sabun Cuci', estimatedPrice: 15000, checked: false, categoryId: 'makan' },
      ],
      expenses: [],
    };

    const update = vi.fn((fn: (prev: AppState) => AppState) => {
      state = fn(state);
    });
    const notify = vi.fn();

    renderCard({ state, update, notify });

    const checkbox1 = container.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(checkbox1.checked).toBe(false);

    click('input[type="checkbox"]');
    expect(state.shoppingList[0]?.checked).toBe(true);

    renderCard({ state, update, notify });
    expect(container.textContent).toContain('1 di keranjang');

    click('#shopping-checkout-button');

    expect(state.expenses).toHaveLength(1);
    expect(state.expenses[0]?.amount).toBe(30000);
    expect(state.expenses[0]?.note).toBe('Belanja: Telur Ayam 1kg');
    expect(state.expenses[0]?.categoryId).toBe('makan');

    expect(state.shoppingList).toHaveLength(1);
    expect(state.shoppingList[0]?.name).toBe('Sabun Cuci');

    expect(notify).toHaveBeenCalledWith(
      expect.stringContaining('Berhasil mencatat belanjaan'),
      expect.any(Object),
    );
  });

  it('dapat menghapus item dari daftar belanja dan undo', () => {
    let state: AppState = {
      ...initialState(),
      shoppingList: [
        { id: 'item-1', name: 'Kopi Bubuk', estimatedPrice: 12000, checked: false, categoryId: 'makan' },
      ],
    };

    const update = vi.fn((fn: (prev: AppState) => AppState) => {
      state = fn(state);
    });
    const notify = vi.fn();

    renderCard({ state, update, notify });

    click('.shopping-delete-btn');

    expect(state.shoppingList).toHaveLength(0);
    expect(notify).toHaveBeenCalledWith('Barang "Kopi Bubuk" dihapus.', expect.objectContaining({ undo: expect.any(Function) }));
  });
});
