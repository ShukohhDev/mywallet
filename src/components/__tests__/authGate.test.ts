// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { AuthGate } from '../react/AuthGate';
import { getDeviceTheme, setDeviceTheme } from '../../lib/prefs.js';

describe('AuthGate component', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    document.documentElement.dataset.theme = 'light';
    setDeviceTheme('light');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    root.unmount();
    container.remove();
  });

  it('menampilkan tombol tema di sebelah kiri tombol ganti bahasa dan mengubah tema', () => {
    flushSync(() => {
      root.render(createElement(AuthGate, { onAuthed: () => {} }));
    });

    const topActions = container.querySelector('.auth-top-actions')!;
    expect(topActions).toBeTruthy();

    const themeBtn = topActions.querySelector<HTMLButtonElement>('#btn-auth-theme')!;
    const langBtn = topActions.querySelector<HTMLButtonElement>('.btn-lang-toggle')!;
    expect(themeBtn).toBeTruthy();
    expect(langBtn).toBeTruthy();

    expect(themeBtn.nextElementSibling).toBe(langBtn);
    expect(document.documentElement.dataset.theme).toBe('light');

    flushSync(() => {
      themeBtn.click();
    });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(getDeviceTheme()).toBe('dark');

    flushSync(() => {
      container.querySelector<HTMLButtonElement>('#btn-auth-theme')!.click();
    });
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(getDeviceTheme()).toBe('light');
  });
});
