// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'react-dom';
import { mountApp } from '../App.js';
import { register } from '../lib/auth.js';
import { loadState } from '../lib/storage.js';
import { formatIDR, daysBetween, toISO, addDays } from '../lib/money.js';
import { periodRange } from '../lib/allocation.js';
import { saveReceipt } from '../lib/receipts.js';

vi.mock('../lib/rates.js', () => ({
  refreshUsdRate: vi.fn(async () => undefined),
  onRateUpdate: vi.fn(() => () => undefined),
}));

vi.mock('../lib/receipts.js', () => ({
  saveReceipt: vi.fn(async () => 'rcp-mock'),
  getReceipt: vi.fn(async () => null),
  deleteReceipt: vi.fn(async () => undefined),
}));

let container: HTMLDivElement;
let unmount: (() => void) | undefined;

const setValue = (selector: string, value: string): HTMLInputElement => {
  const input = container.querySelector<HTMLInputElement>(selector);
  if (!input) throw new Error(`elemen ${selector} tidak ditemukan`);
  flushSync(() => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return input;
};

const setSelect = (selector: string, value: string) => {
  const select = container.querySelector<HTMLSelectElement>(selector);
  if (!select) throw new Error(`elemen ${selector} tidak ditemukan`);
  flushSync(() => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')!.set!;
    setter.call(select, value);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
};

const pickDay = (groupId: string, day: number) => {
  const button = container.querySelector<HTMLElement>(`#${groupId} [data-day="${day}"]`);
  if (!button) throw new Error(`tanggal ${day} di ${groupId} tidak ditemukan`);
  flushSync(() => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
};

const click = (selector: string) => {
  const element = container.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`elemen ${selector} tidak ditemukan`);
  flushSync(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
};

const clickText = (selector: string, text: string) => {
  const element = [...container.querySelectorAll<HTMLElement>(selector)].find((item) => item.textContent?.includes(text))!;
  if (!element) throw new Error(`elemen ${selector} berisi "${text}" tidak ditemukan`);
  flushSync(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
};

beforeEach(async () => {
  Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.confirm = () => true;
  // login wajib: buat akun test dulu supaya data ter-namespaces
  const failure = await register('tester', 'kata123');
  expect(failure).toBeNull();
  container = document.createElement('div');
  document.body.appendChild(container);
  unmount = mountApp(container);
});

afterEach(() => {
  Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
  unmount?.();
  container.remove();
});

describe('alur aplikasi', () => {
  it('membuka pilihan periode saat pertama kali', () => {
    expect(container.textContent).toContain('My Wallet');
    expect(container.textContent).toContain('1 Minggu');
    expect(container.textContent).toContain('1 Bulan');
  });

  it('wizard onboarding memilih profil sebelum periode', () => {
    expect(container.textContent).toContain('Langkah 1');
    const cards = [...container.querySelectorAll('.wizard-card')];
    expect(cards).toHaveLength(2);

    const kos = cards.find((card) => card.textContent?.includes('Tinggal di Kos'))!;
    flushSync(() => { kos.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    expect(container.querySelector<HTMLElement>('.wizard-card')!).toBeNull();

    click('.period-option');
    setValue('#allowance', '700000');
    const allowance = container.querySelector<HTMLInputElement>('#allowance')!.closest('section')!;
    expect(allowance.textContent).toContain('Laundry');
  });

  it('memilih 1 minggu lalu menghitung alokasi profil tinggal di rumah', () => {
    click('.period-option');
    setValue('#allowance', '700000');

    expect(container.textContent).toContain('Hasil alokasi');
    expect(container.textContent).toContain('210.000');
    expect(container.textContent).toContain('105.000');
    expect(container.textContent).toContain('49.000');
    expect(container.textContent).toContain('140.000');
    expect(container.textContent).toContain('Boleh belanja hari ini');
  });

  it('mengganti profil alokasi dari chip di pemilih periode', () => {
    click('.period-option');
    clickText('button', 'Periode: 1 Minggu');
    expect(container.querySelectorAll('.profile-chip')).toHaveLength(2);
    expect(container.querySelector('.profile-chip-on')?.textContent).toBe('Tinggal di Rumah');

    clickText('.profile-chip', 'Tinggal di Kos');
    expect(container.querySelector('.profile-chip-on')?.textContent).toBe('Tinggal di Kos');
    clickText('button', 'Batal');

    const options = [...container.querySelectorAll('#exp-cat option')].map((option) => option.textContent);
    expect(options.some((text) => text?.includes('Laundry'))).toBe(true);
    expect(options.some((text) => text?.includes('Sewa kos + listrik + keamanan'))).toBe(true);

    setValue('#allowance', '700000');
    expect(container.textContent).toContain('210.000');
    expect(container.textContent).toContain('168.000');
  });

  it('kustomisasi kartu saku dan nominal pada profil tinggal di rumah tetap tersimpan saat berganti ke tinggal di kos lalu kembali lagi', () => {
    click('.period-option');
    setValue('#allowance', '500000');

    const makanInput = container.querySelector<HTMLInputElement>('#alloc-makan')!;
    expect(makanInput).toBeTruthy();
    setValue('#alloc-makan', '250000');

    const transportInput = container.querySelector<HTMLInputElement>('#alloc-transport')!;
    expect(transportInput).toBeTruthy();
    setValue('#alloc-transport', '0');
    flushSync(() => { transportInput.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });

    // Ganti profil ke Tinggal di Kos
    clickText('button', 'Periode: 1 Minggu');
    clickText('.profile-chip', 'Tinggal di Kos');
    clickText('button', 'Batal');

    expect(container.textContent).toContain('Sewa kos + listrik + keamanan');

    // Ganti profil kembali ke Tinggal di Rumah
    clickText('button', 'Periode: 1 Minggu');
    clickText('.profile-chip', 'Tinggal di Rumah');
    clickText('button', 'Batal');

    expect(container.querySelector<HTMLInputElement>('#alloc-makan')?.value).toBe('250.000');
    expect(container.querySelector<HTMLInputElement>('#alloc-transport')!).toBeNull();
  });

  it('pilihan kategori pada panel pengeluaran hanya menampilkan kategori hasil alokasi aktif', () => {
    click('.period-option');
    setValue('#allowance', '700000');

    const options = [...container.querySelectorAll('#exp-cat option')].map((opt) => opt.textContent);
    expect(options.some((t) => t?.includes('Laundry'))).toBe(false);
    expect(options.some((t) => t?.includes('Belanja bulanan'))).toBe(false);
    expect(options.some((t) => t?.includes('Cicilan'))).toBe(false);
    expect(options.some((t) => t?.includes('Tagihan'))).toBe(false);
    expect(options.some((t) => t?.includes('Makan & minum'))).toBe(true);
    expect(options.some((t) => t?.includes('Transportasi/bensin'))).toBe(true);
    expect(options.some((t) => t?.includes('Nongkrong & ngopi'))).toBe(true);
    expect(options.some((t) => t?.includes('Dana darurat'))).toBe(true);
    expect(options.some((t) => t?.includes('Ditabung'))).toBe(true);
  });

  it('menambah tagihan dan utang lewat Kewajiban, lalu membayarnya tercatat sebagai pengeluaran', () => {
    click('.period-option');
    const now = new Date();
    const maxDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const soon = now.getDate() < maxDays ? now.getDate() + 1 : 1;

    setValue('#bill-name', 'Listrik');
    setValue('#bill-amount', '150000');
    pickDay('bill-due', soon);
    clickText('button', '+ Tambah tagihan');

    expect(container.textContent).toContain('tiap tgl');
    expect(container.querySelector('.insight-list')?.textContent).toContain('Listrik');
    expect(container.querySelector('.insight-list')?.textContent).toMatch(/jatuh tempo|H-\d/);

    clickText('.ob-row button', 'Bayar');
    clickText('button', 'Konfirmasi Bayar');
    expect(container.textContent).toContain('Lunas bulan ini');
    expect(container.textContent).toContain('Menampilkan 1 dari 1 catatan');

    setValue('#debt-name', 'Motor');
    setValue('#debt-total', '6000000');
    setValue('#debt-installment', '500000');
    pickDay('debt-due', 10);
    clickText('button', '+ Tambah utang');
    expect(container.textContent).toContain('Terbayar');
    expect(container.textContent).toContain('6.000.000');

    clickText('.ob-row button', 'Bayar angsuran');
    clickText('button', 'Konfirmasi Bayar');
    expect(container.textContent).toContain('500.000');
    expect(container.textContent).toContain('Menampilkan 2 dari 2 catatan');
  });

  it('menampilkan penanda kewajiban di kalender pengeluaran', () => {
    click('.period-option');
    setValue('#bill-name', 'Internet rumah');
    setValue('#bill-amount', '150000');
    pickDay('bill-due', 10);
    clickText('button', '+ Tambah tagihan');

    expect(container.querySelectorAll('.cal-dot-bill').length).toBeGreaterThan(0);
    expect(container.querySelector('.cal-legend')?.textContent).toContain('Tagihan');
    expect(container.querySelector('.cal-legend')?.textContent).toContain('Utang');

    const dayCell = [...container.querySelectorAll<HTMLElement>('.cal-cell')].find((cell) => cell.textContent?.includes('10'))!;
    expect(dayCell!.querySelector<HTMLElement>('.cal-dot-bill')!).toBeTruthy();
    expect(dayCell?.getAttribute('title')).toContain('Internet rumah');

    flushSync(() => { dayCell.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    const detail = container.querySelector<HTMLElement>('.cal-detail')!;
    expect(detail.textContent).toContain('Internet rumah');
    expect(detail.textContent).toContain('Tagihan');

    clickText('.cal-detail button', 'Tandai lunas');
    expect(container.querySelector('.cal-detail')?.textContent).toContain('lunas');
    expect(container.querySelector<HTMLElement>('.cal-dot-bill.cal-dot-paid')!).toBeTruthy();
    expect(container.querySelector<HTMLElement>('.cal-cell .cal-dot-bill:not(.cal-dot-paid)')).toBeNull();
    expect(container.textContent).toContain('Lunas bulan ini');
  });

  it('mengelola dompet dan mengonversi total ke USD dengan kurs otomatis', () => {
    click('.period-option');

    expect(container.textContent).toContain('Dompet & E-wallet');
    setValue('#w-bal-wallet-rekening', '1570000');
    expect(container.querySelector('.wallet-total-value')?.textContent).toContain('1.570.000');

    clickText('.card-head .nav-chip', 'USD');
    const note = container.querySelector<HTMLElement>('[data-testid="rate-note"]')!;
    expect(note).toBeTruthy();
    expect(note.textContent).toMatch(/1 USD = Rp/);
    expect(container.querySelector('.wallet-total-value')?.textContent).toBe('$98');
    expect(container.querySelector<HTMLElement>('#wallet-rate')!).toBeNull();

    clickText('.card-head .nav-chip', 'Rp');
    expect(container.querySelector<HTMLElement>('[data-testid="rate-note"]')!).toBeNull();

    clickText('button', '+ Tambah dompet');
    expect(container.querySelectorAll('.ob-row')).toHaveLength(4);

    clickText('.ob-row .btn-danger', 'Hapus');
    expect(container.querySelectorAll('.ob-row')).toHaveLength(3);
  });

  it('tabungan akhir periode tampil di panel kiri dan tidak muncul di daftar dompet & e-wallet', () => {
    click('.period-option');

    expect(container.textContent).toContain('Tabungan Akhir Periode');
    const endInput = container.querySelector<HTMLElement>('.dompet-panel #w-bal-wallet-end-savings')!;
    expect(endInput).toBeNull();

    const endSavingsCard = [...container.querySelectorAll<HTMLElement>('.card')].find((c) =>
      c.textContent?.includes('Tabungan Akhir Periode') && c.classList.contains('aset-card'),
    )!;
    expect(endSavingsCard).toBeTruthy();
  });

  it('melampirkan bukti pada pengeluaran lalu menampilkan tombol lihat bukti', async () => {
    click('.period-option');

    setValue('#exp-amount', '25000');
    setSelect('#exp-wallet', 'wallet-tunai');
    const input = container.querySelector<HTMLElement>('#exp-receipt')!;
    const file = new File(['bukti'], 'bukti.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    flushSync(() => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(saveReceipt).toHaveBeenCalledWith(file);
    expect(container.textContent).toContain('Bukti terlampir');

    clickText('button', 'Catat pengeluaran');
    expect(container.textContent).toContain('Menampilkan 1 dari 1 catatan');
    expect([...container.querySelectorAll('.tx-actions button')].some((b) => b.textContent === 'Bukti')).toBe(true);
  });

  it('menampilkan tren per kategori dengan pesan kosong lalu grafik', () => {
    click('.period-option');
    expect(container.textContent).toContain('Tren per Kategori');
    expect(container.textContent).toContain('Belum ada pengeluaran pada kategori ini.');

    setValue('#exp-amount', '15000');
    setSelect('#exp-wallet', 'wallet-tunai');
    clickText('button', 'Catat pengeluaran');
    expect(container.querySelector<HTMLElement>('.chart-box')!).not.toBeNull();

    setSelect('[aria-label="Kategori tren"]', 'transport');
    expect(container.textContent).toContain('Belum ada pengeluaran pada kategori ini.');
  });

  it('membuka kalkulator lewat tombol melayang lalu menutup dengan Esc dan setelah Pakai angka', () => {
    click('.period-option');
    expect(container.querySelector<HTMLElement>('.calc-pop')!).toBeNull();

    click('.fab:not(.fab-theme)');
    expect(container.querySelector<HTMLElement>('.calc-pop')!).not.toBeNull();

    flushSync(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(container.querySelector<HTMLElement>('.calc-pop')!).toBeNull();

    click('.fab:not(.fab-theme)');
    const key7 = [...container.querySelectorAll<HTMLElement>('.calc-pop .calc-key')].find((b) => b.textContent === '7')!;
    flushSync(() => { key7.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    const useNumber = [...container.querySelectorAll<HTMLElement>('.calc-pop button')].find((button) =>
      button.textContent?.includes('Pakai angka'),
    )!;
    expect(useNumber).toBeTruthy();
    flushSync(() => { useNumber.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    expect(container.querySelector<HTMLElement>('.calc-pop')!).toBeNull();
  });

  it('berganti tema lewat tombol melayang', () => {
    expect(document.documentElement.dataset.theme).toBe('light');
    click('.fab-theme');
    expect(document.documentElement.dataset.theme).toBe('dark');
    click('.fab-theme');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('menambah incaran wishlist dan menyetor dana kepadanya', () => {
    click('.period-option');
    clickText('button', 'Tambah incaran baru');

    const wishCard = [...container.querySelectorAll<HTMLElement>('section.card')].find((card) =>
      card.textContent?.includes('Wishlist / Incaran Beli'),
    )!;
    expect(wishCard).toBeTruthy();

    const [nameInput, priceInput, , depositInput] = [...wishCard.querySelectorAll('input')];
    expect(nameInput.value).toBe('Incaran 1');
    expect(wishCard.textContent).toContain('(0%)');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
    const type = (inp: HTMLInputElement, value: string) => {
      setter.call(inp, value);
      flushSync(() => { inp.dispatchEvent(new Event('input', { bubbles: true })); });
    };
    type(nameInput, 'HP baru');
    type(priceInput, '500000');
    type(depositInput, '50000');

    expect(wishCard.textContent).toContain('500.000');
    const setor = [...wishCard.querySelectorAll<HTMLElement>('button')].find((button) => button.textContent === 'Setor')!;
    expect(setor).toBeTruthy();
    flushSync(() => { setor.dispatchEvent(new MouseEvent('click', { bubbles: true })); });

    expect(wishCard.textContent).toContain('(10%)');
    expect(wishCard.textContent).toContain('setoran tercatat');
    expect(container.textContent).toContain('Setoran HP baru');
  }, 15000);

  it('menampilkan baris aksi data dan toast saat dicadangkan', () => {
    expect(container.textContent).toContain('Data & Cadangan');
    expect(container.textContent).toContain('Cadangkan');
    expect(container.textContent).toContain('Pulihkan');
    expect(container.textContent).toContain('Excel');
    expect([...container.querySelectorAll('#nav-beranda section.card h2')].some((h) => h.textContent === 'Total Aset')).toBe(true);
    expect([...container.querySelectorAll('#nav-data section.card h2')].some((h) => h.textContent === 'Laporkan Masalah')).toBe(true);
    expect(
      [...container.querySelectorAll('#nav-data section.card h2')].some((h) => h.textContent === 'Data & Cadangan'),
    ).toBe(true);

    globalThis.URL.createObjectURL = vi.fn(() => 'blob:test');
    globalThis.URL.revokeObjectURL = vi.fn();
    click('.period-option');
    clickText('button', 'Cadangkan');
    expect(container.querySelector('.toast')?.textContent).toContain('Cadangan tersimpan');
  });

  it('tombol catat cepat di baris navigasi saat scroll membuka popover form ringkas', async () => {
    click('.period-option');

    Object.defineProperty(window, 'scrollY', { value: 120, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));

    clickText('.section-nav-actions button', '+ Pengeluaran');
    expect(container.querySelector<HTMLElement>('.quick-pop #qk-amount')!).not.toBeNull();

    setValue('#qk-note', 'kopi susu');
    setValue('#qk-amount', '18000');
    setSelect('#qk-wallet', 'wallet-tunai');
    const form = container.querySelector<HTMLInputElement>('#qk-amount')!.closest('form')!;
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

    expect(container.querySelector('.toast')?.textContent).toContain('Pengeluaran dicatat');
    expect(container.querySelector<HTMLInputElement>('#qk-amount')!).toBeTruthy();
    const expenseRow = [...container.querySelectorAll<HTMLElement>('#nav-catat .tx')].find((li) =>
      li.textContent?.includes('kopi susu'),
    )!;
    expect(expenseRow).toBeTruthy();
    expect(expenseRow.textContent).toContain('18.000');

    clickText('.section-nav-actions button', '+ Pemasukan');
    expect(container.querySelector<HTMLElement>('.quick-pop #qk-source')!).not.toBeNull();
    setValue('#qk-amount', '50000');
    const incomeForm = container.querySelector<HTMLInputElement>('#qk-amount')!.closest('form')!;
    flushSync(() => { incomeForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

    expect(container.querySelector('.toast')?.textContent).toContain('Pemasukan dicatat');
    const incomeRow = [...container.querySelectorAll<HTMLElement>('#nav-catat .tx')].find((li) => li.querySelector<HTMLElement>('.tx-in')!)!;
    expect(incomeRow.textContent).toContain('Uang Lembaran');
    expect(incomeRow.textContent).toContain('50.000');

    clickText('.section-nav-actions button', '+ Pemasukan');
    expect(container.querySelector<HTMLElement>('.quick-pop #qk-source')!).toBeNull();

    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

  it('shortcut E/P membuka popover dan diabaikan saat mengetik di input', async () => {
    Object.defineProperty(window, 'scrollY', { value: 120, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));

    flushSync(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' })); });
    expect(container.querySelector<HTMLElement>('.quick-pop #qk-amount')!).not.toBeNull();

    const amount = container.querySelector<HTMLInputElement>('#qk-amount')!;
    flushSync(() => { amount.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true })); });
    expect(container.querySelector<HTMLElement>('.quick-pop #qk-amount')!).not.toBeNull();
    expect(container.querySelector<HTMLElement>('.quick-pop #qk-source')!).toBeNull();

    flushSync(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' })); });
    expect(container.querySelector<HTMLElement>('.quick-pop')!).toBeNull();

    flushSync(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' })); });
    expect(container.querySelector<HTMLElement>('.quick-pop #qk-source')!).not.toBeNull();

    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

  it('klik di luar tombol catat cepat menutup popover', async () => {
    Object.defineProperty(window, 'scrollY', { value: 120, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));

    clickText('.section-nav-actions button', '+ Pengeluaran');
    expect(container.querySelector<HTMLElement>('.quick-pop')!).not.toBeNull();
    flushSync(() => { document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
    expect(container.querySelector<HTMLElement>('.quick-pop')!).toBeNull();

    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

  it('tombol catat cepat di baris navigasi sticky saat scroll membuka popover form tanpa terpotong', async () => {
    click('.period-option');

    // Simulasikan scroll melewati topbar
    Object.defineProperty(window, 'scrollY', { value: 120, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));

    // Tombol di baris navigasi sticky (.section-nav-actions) harus aktif
    const navExpenseBtn = container.querySelector<HTMLElement>('.section-nav-actions .btn-quick-expense')!;
    expect(navExpenseBtn).toBeTruthy();

    flushSync(() => { navExpenseBtn.click(); });

    // Popover terbuka dan tidak terpotong (memiliki elemen form)
    const popover = container.querySelector<HTMLElement>('.section-nav-actions .quick-pop')!;
    expect(popover).not.toBeNull();
    expect(popover?.querySelector<HTMLInputElement>('#qk-amount')!).not.toBeNull();

    // Cek tombol pemasukan di sticky nav juga dapat membuka popover pemasukan
    const navIncomeBtn = container.querySelector<HTMLElement>('.section-nav-actions .btn-quick-income')!;
    expect(navIncomeBtn).toBeTruthy();
    flushSync(() => { navIncomeBtn.click(); });
    const incomePop = container.querySelector<HTMLElement>('.section-nav-actions .quick-pop')!;
    expect(incomePop!.querySelector<HTMLElement>('#qk-source')!).not.toBeNull();

    // Tutup kembali
    flushSync(() => { navIncomeBtn.click(); });
    expect(container.querySelector<HTMLElement>('.section-nav-actions .quick-pop')!).toBeNull();

    // Kembalikan scrollY ke 0
    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

  it('kartu 7 hari menampilkan total dan menyalin ringkasan hari ini', async () => {
    expect(container.querySelector('.week-card .card-head h2')?.textContent).toBe('7 Hari Terakhir');
    expect(container.querySelector<HTMLElement>('.week-card .spark-wrap')!).not.toBeNull();
    expect(container.querySelector('.week-card')?.textContent).toContain('0');

    const writeText = vi.fn(async (_text) => undefined);
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });

    const copyButton = [...container.querySelectorAll<HTMLElement>('.week-card button')].find((button) =>
      button.textContent?.includes('Salin ringkasan hari ini'),
    )!;
    flushSync(() => { copyButton.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container.querySelector('.toast')?.textContent).toContain('Ringkasan hari ini disalin');
    expect(writeText.mock.calls[0][0]).toContain('Belum ada pengeluaran hari ini');

    Object.defineProperty(window, 'scrollY', { value: 120, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));

    clickText('.section-nav-actions button', '+ Pengeluaran');
    setValue('#qk-amount', '18000');
    setSelect('#qk-wallet', 'wallet-tunai');
    const form = container.querySelector<HTMLInputElement>('#qk-amount')!.closest('form')!;
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(container.querySelector('.week-card')?.textContent).toContain('18.000');

    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));

    flushSync(() => { copyButton.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const copied = writeText.mock.calls[1][0];
    expect(copied).toContain('Pengeluaran hari ini: Rp');
    expect(copied).toContain('Makan & minum');
    expect(copied).toContain('18.000');
  });

  it('mengubah alokasi lewat tabel persen dengan redistribusi kategori opsional', () => {
    click('.period-option');
    setValue('#allowance', '700000');

    clickText('button', 'Ubah alokasi');
    const table = container.querySelector<HTMLElement>('.alloc-table')!;
    expect(table).not.toBeNull();
    expect(table?.textContent).toContain('Tinggal di Rumah');

    setValue('[aria-label="Persen Makan & minum"]', '50');
    expect(container.querySelector('.alloc-check.text-danger')?.textContent).toBe('BELUM');

    setValue('[aria-label="Persen Transportasi/bensin"]', '0');
    expect(container.querySelector('.alloc-check-ok')?.textContent).toBe('OK');

    const simpan = [...container.querySelectorAll<HTMLButtonElement>('.alloc-edit button')].find((b) =>
      b.textContent?.includes('Simpan alokasi'),
    )!;
    expect(simpan.disabled).toBe(false);

    const langganan = container.querySelector<HTMLInputElement>('[aria-label="Opsional Langganan"]')!;
    expect(langganan.checked).toBe(true);
    click('[aria-label="Opsional Langganan"]');
    expect(langganan.checked).toBe(false);
    expect(container.querySelector<HTMLInputElement>('[aria-label="Persen Makan & minum"]')!.value).toBe('51.5');
    expect(container.querySelector('.alloc-check-ok')?.textContent).toBe('OK');

    click('[aria-label="Opsional Langganan"]');
    expect(langganan.checked).toBe(true);
    expect(container.querySelector('.alloc-check-ok')?.textContent).toBe('OK');

    clickText('.alloc-edit button', 'Simpan alokasi');
    expect(container.querySelector<HTMLElement>('.alloc-table')!).toBeNull();
    expect(container.querySelector<HTMLInputElement>('#alloc-makan')!.value).toBe('350.000');
    expect(container.querySelector('.alloc-cards')?.textContent).toContain('Langganan');
  });

  it('mengedit nominal hasil alokasi mengubah persen lalu memperingatkan bila total tak 100%', () => {
    click('.period-option');
    setValue('#allowance', '700000');

    setValue('#alloc-makan', '350000');
    expect(container.querySelector('.alloc-cards')?.textContent).toContain('50% dari uang jajan');
    expect(container.textContent).toContain('Total persen alokasi 120%');

    setValue('#alloc-makan', '210000');
    expect(container.querySelector('.alloc-cards')?.textContent).toContain('30% dari uang jajan');
    expect(container.textContent).not.toContain('Total persen alokasi');

    // nominal 0 ditunda sampai blur supaya kartu tidak hilang saat dikosongkan
    const input = setValue('#alloc-makan', '');
    expect(container.querySelector('.alloc-cards')?.textContent).toContain('Makan & minum');
    flushSync(() => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
    expect(container.querySelector('.alloc-cards')?.textContent).not.toContain('Makan & minum');
    expect(container.textContent).toContain('Total persen alokasi 70%');
  });

  it('menambah kategori baru dan mengurangi alokasi jadi 0 di editor', () => {
    click('.period-option');
    setValue('#allowance', '700000');

    clickText('button', 'Ubah alokasi');
    setValue('[aria-label="Nama kategori baru"]', 'Kopi');
    clickText('.alloc-add button', '+ Tambah kategori');
    expect(container.querySelector<HTMLInputElement>('[aria-label="Persen Kopi"]')!).not.toBeNull();

    const simpan = [...container.querySelectorAll<HTMLButtonElement>('.alloc-edit button')].find((b) =>
      b.textContent?.includes('Simpan alokasi'),
    )!;
    expect(simpan.disabled).toBe(false);

    const kurangi = [...container.querySelectorAll<HTMLButtonElement>('.alloc-edit button')].find((b) => b.textContent === 'Kurangi')!;
    flushSync(() => { kurangi.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    expect(container.querySelector('.alloc-check.text-danger')?.textContent).toBe('BELUM');
    expect(simpan.disabled).toBe(true);

    setValue('[aria-label="Persen Makan & minum"]', '30');
    expect(container.querySelector('.alloc-check-ok')?.textContent).toBe('OK');
    clickText('.alloc-edit button', 'Simpan alokasi');

    expect(container.querySelector<HTMLElement>('.alloc-table')!).toBeNull();
    expect(container.textContent).toContain('Kopi');
  });

  it('kolom jenis kategori tersimpan dan mengatur perilaku rollover', () => {
    click('.period-option');
    setValue('#allowance', '700000');
    clickText('button', 'Ubah alokasi');

    expect(container.querySelector<HTMLSelectElement>('[aria-label="Jenis Makan & minum"]')!.value).toBe('harian');
    expect(container.querySelector<HTMLSelectElement>('[aria-label="Jenis Nongkrong & ngopi"]')!.value).toBe('keinginan');

    setSelect('[aria-label="Jenis Makan & minum"]', 'keinginan');
    clickText('.alloc-edit button', 'Simpan alokasi');
    expect(container.querySelector<HTMLElement>('.alloc-table')!).toBeNull();

    clickText('button', 'Ubah alokasi');
    expect(container.querySelector<HTMLSelectElement>('[aria-label="Jenis Makan & minum"]')!.value).toBe('keinginan');
  });

  it('mencatat pengeluaran besar dan memicu insight', () => {
    click('.period-option');
    setValue('#allowance', '700000');

    setValue('#exp-note', 'nasi goreng');
    setValue('#exp-amount', '750000');
    setSelect('#exp-wallet', 'wallet-tunai');

    const form = container.querySelector<HTMLInputElement>('#exp-note')!.closest('form')!;
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

    expect(container.textContent).toContain('nasi goreng');
    expect(container.textContent).toContain('Saran Otomatis');
  });

  it('menghitung rekomendasi setoran target tabungan', () => {
    click('.period-option');
    const addButton = [...container.querySelectorAll<HTMLElement>('button')].find((b) =>
      b.textContent?.includes('Tambah target baru'),
    )!;
    flushSync(() => { addButton.dispatchEvent(new MouseEvent('click', { bubbles: true })); });

    expect(container.textContent).toContain('Target Tabungan');
    setValue('.goal .input-money', '6000000');

    expect(container.textContent).toContain('Perhitungan untuk');
    expect(container.textContent).toContain('Rekomendasi setoran');
    expect(container.textContent).toContain('/ bulan');
  });

  it('menambah lalu mengedit pemasukan', () => {
    click('.period-option');
    setSelect('#inc-source', 'Transfer');
    setValue('#inc-amount', '50000');
    const form = container.querySelector<HTMLInputElement>('#inc-source')!.closest('form')!;
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

    const incomeItem = [...container.querySelectorAll<HTMLElement>('.tx')].find((li) => li.querySelector<HTMLElement>('.tx-in')!)!;
    expect(incomeItem.textContent).toContain('Transfer');
    const editButton = [...incomeItem.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent === 'Ubah')!;
    flushSync(() => { editButton.dispatchEvent(new MouseEvent('click', { bubbles: true })); });

    setSelect('#inc-source', 'Uang Lembaran');
    setValue('#inc-amount', '75000');
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

    const listText = container.querySelector<HTMLInputElement>('#inc-source')!.closest('section')!.querySelector<HTMLElement>('.tx-list')!.textContent;
    expect(listText).toContain('Uang Lembaran');
    expect(listText).not.toContain('Transfer');
  });

  it('tujuan pemasukan mengalirkan dana (Saku Tabungan / e-wallet) lalu dibalik saat dihapus', () => {
    click('.period-option');
    setValue('#allowance', '700000');

    // uang lebaran â†’ Saku Tabungan
    setSelect('#inc-source', 'Uang Lembaran');
    setSelect('#inc-dest', 'pot');
    setValue('#inc-amount', '50000');
    const form = container.querySelector<HTMLInputElement>('#inc-source')!.closest('form')!;
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    const pot = container.querySelector<HTMLElement>('[aria-label="Tabungan akhir periode"]')!;
    expect(pot.textContent).toContain(formatIDR(50_000));
    const incomeList = container.querySelector<HTMLInputElement>('#inc-source')!.closest('section')!.querySelector<HTMLElement>('.tx-list')!;
    expect(incomeList.textContent).toContain('ke Saku Tabungan');

    // transfer â†’ e-wallet: total aset naik
    const asetBefore = container.querySelector<HTMLElement>('.aset-total')!.textContent;
    setSelect('#inc-source', 'Transfer');
    setSelect('#inc-dest', 'wallet:wallet-ewallet');
    setValue('#inc-amount', '30000');
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    const asetAfter = container.querySelector<HTMLElement>('.aset-total')!.textContent;
    expect(asetAfter).not.toBe(asetBefore);

    // hapus pemasukan pertama (Saku Tabungan) â†’ pot kembali 0, bisa diurungkan
    const potIncome = [...container.querySelectorAll<HTMLElement>('.tx')].find((li) =>
      li.textContent?.includes('ke Saku Tabungan'),
    )!;
    flushSync(() => { [...potIncome.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent === 'Hapus')!.click(); });
    expect(container.querySelector<HTMLElement>('[aria-label="Tabungan akhir periode"]')!.textContent).toContain(formatIDR(0));
    clickText('.toast button', 'Urungkan');
    expect(container.querySelector<HTMLElement>('[aria-label="Tabungan akhir periode"]')!.textContent).toContain(formatIDR(50_000));
  });

  it('mengedit nominal pemasukan membetulkan tujuan dengan delta', () => {
    click('.period-option');
    setValue('#allowance', '700000');

    setSelect('#inc-dest', 'pot');
    setValue('#inc-amount', '40000');
    const form = container.querySelector<HTMLInputElement>('#inc-source')!.closest('form')!;
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(container.querySelector<HTMLElement>('[aria-label="Tabungan akhir periode"]')!.textContent).toContain(formatIDR(40_000));

    const item = [...container.querySelectorAll<HTMLElement>('.tx')].find((li) => li.querySelector<HTMLElement>('.tx-in')!)!;
    flushSync(() => { [...item.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent === 'Ubah')!.click(); });
    setValue('#inc-amount', '25000');
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(container.querySelector<HTMLElement>('[aria-label="Tabungan akhir periode"]')!.textContent).toContain(formatIDR(25_000));
  });

  it('menghapus catatan lalu mengurungkannya lewat toast', () => {
    click('.period-option');
    setValue('#exp-note', 'nasi goreng');
    setValue('#exp-amount', '9000');
    setSelect('#exp-wallet', 'wallet-tunai');
    const form = container.querySelector<HTMLInputElement>('#exp-amount')!.closest('form')!;
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(container.textContent).toContain('nasi goreng');

    const row = [...container.querySelectorAll<HTMLElement>('.tx')].find((li) => li.textContent?.includes('nasi goreng'))!;
    const del = row.querySelector<HTMLElement>('.btn-danger')!;
    flushSync(() => { del.dispatchEvent(new MouseEvent('click', { bubbles: true })); });

    const txList = container.querySelector<HTMLInputElement>('#exp-amount')!.closest('section')!.querySelector<HTMLElement>('.tx-list')!;
    expect(txList.textContent).not.toContain('nasi goreng');

    const toastEl = container.querySelector<HTMLElement>('.toast')!;
    expect(toastEl.textContent).toContain('Catatan dihapus');
    clickText('.toast button', 'Urungkan');
    expect(txList.textContent).toContain('nasi goreng');
    expect(container.querySelector<HTMLElement>('.toast')!).toBeNull();
  });

  it('pengeluaran kategori tabungan menambah saldo target yang dipilih', () => {
    click('.period-option');

    const addButton = [...container.querySelectorAll<HTMLElement>('button')].find((b) =>
      b.textContent?.includes('Tambah target baru'),
    )!;
    flushSync(() => { addButton.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    setValue('.goal .input-money', '100000');

    setSelect('#exp-cat', 'tabungan');
    expect(container.querySelector<HTMLElement>('#exp-goal')!).not.toBeNull();

    setValue('#exp-amount', '30000');
    setSelect('#exp-wallet', 'wallet-tunai');
    const form = container.querySelector<HTMLInputElement>('#exp-note')!.closest('form')!;
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

    expect(container.textContent).toContain(`${formatIDR(30_000)} / ${formatIDR(100_000)} (30%)`);
    expect(container.textContent).toContain('dari catatan kategori tabungan');
  });

  it('laporan bulanan menampilkan ringkasan dan bisa dicetak', () => {
    click('.period-option');
    expect(container.textContent).toContain('Laporan Bulanan');

    const print = vi.spyOn(window, 'print').mockImplementation(() => { });
    const printButton = [...container.querySelectorAll<HTMLElement>('button')].find(
      (b) => b.textContent === 'Cetak / Simpan PDF',
    )!;
    flushSync(() => { printButton.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    expect(print).toHaveBeenCalledTimes(1);
    print.mockRestore();
  });
});

describe('akun & catatan aktivitas', () => {
  it('konfirmasi keluar: tombol batal membatalkan logout dan tetap berada di dalam aplikasi', () => {
    clickText('button', 'Keluar');
    const modal = container.querySelector<HTMLElement>('#modal-logout-confirm')!;
    expect(modal).not.toBeNull();
    expect(modal.textContent).toContain('Konfirmasi Keluar');
    expect(modal.textContent).toContain('tester');

    // Klik tombol Batal
    clickText('button', 'Batal');
    expect(container.querySelector<HTMLElement>('#modal-logout-confirm')!).toBeNull();
    expect(container.querySelector<HTMLElement>('.auth-gate')!).toBeNull();
    expect(container.querySelector('.chip-user')?.textContent).toBe('tester');
  });

  it('keluar membuka layar masuk, masuk lagi kembali ke aplikasi', async () => {
    clickText('button', 'Keluar');
    expect(container.querySelector<HTMLElement>('#modal-logout-confirm')!).not.toBeNull();
    clickText('button', 'Ya, Keluar');
    expect(container.querySelector<HTMLElement>('.auth-gate')!).not.toBeNull();
    expect(container.textContent).toContain('Akun di perangkat ini');
    expect(container.querySelector('.auth-names')?.textContent).toBe('tester');

    setValue('#auth-user', 'tester');
    setValue('#auth-pass', 'kata123');
    const card = container.querySelector<HTMLElement>('.auth-card')!;
    flushSync(() => { card.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    for (let i = 0; i < 20 && container.querySelector<HTMLElement>('.auth-gate')!; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    expect(container.querySelector<HTMLElement>('.auth-gate')!).toBeNull();
    expect(container.querySelector('.chip-user')?.textContent).toBe('tester');
    expect(container.textContent).toContain('Keluar dari akun tester');
    expect(container.textContent).toContain('Masuk ke akun tester');
  }, 15000);

  it('pengeluaran baru muncul di Catatan Aktivitas', () => {
    click('.period-option');
    setValue('#exp-note', 'bakso');
    setValue('#exp-amount', '12000');
    setSelect('#exp-wallet', 'wallet-tunai');
    const form = container.querySelector<HTMLInputElement>('#exp-amount')!.closest('form')!;
    flushSync(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

    const newest = container.querySelector<HTMLElement>('.activity-item')!;
    expect(newest.textContent).toContain('Pengeluaran');
    expect(newest.textContent).toContain('bakso');
  });

  it('tema warna yang dipilih pengguna tetap tersimpan setelah muat ulang dan keluar-masuk akun', async () => {
    click('#nav-pengaturan');

    const sageOption = [...container.querySelectorAll<HTMLElement>('.theme-card-option')].find((el) =>
      el.textContent?.includes('Cozy Sage'),
    )!;
    expect(sageOption).toBeTruthy();
    flushSync(() => { sageOption.click(); });
    expect(document.documentElement.dataset.colorTheme).toBe('sage');

    const stateAfterSelect = loadState();
    expect(stateAfterSelect.colorTheme).toBe('sage');

    clickText('button', 'Keluar');
    expect(container.querySelector<HTMLElement>('#modal-logout-confirm')!).not.toBeNull();
    clickText('button', 'Ya, Keluar');
    expect(container.querySelector<HTMLElement>('.auth-gate')!).not.toBeNull();
    expect(document.documentElement.dataset.colorTheme).toBe('sage');

    setValue('#auth-user', 'tester');
    setValue('#auth-pass', 'kata123');
    const card = container.querySelector<HTMLElement>('.auth-card')!;
    flushSync(() => { card.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    for (let i = 0; i < 20 && container.querySelector<HTMLElement>('.auth-gate')!; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    expect(container.querySelector<HTMLElement>('.auth-gate')!).toBeNull();
    expect(document.documentElement.dataset.colorTheme).toBe('sage');
    expect(loadState().colorTheme).toBe('sage');

    click('#nav-pengaturan');
    const nordicOption = [...container.querySelectorAll<HTMLElement>('.theme-card-option')].find((el) =>
      el.textContent?.includes('Nordic Minimalist'),
    )!;
    expect(nordicOption).toBeTruthy();
    flushSync(() => { nordicOption.click(); });
    expect(document.documentElement.dataset.colorTheme).toBe('nordic');
    expect(loadState().colorTheme).toBe('nordic');
  }, 15000);
});

describe('pemasukan tidak tetap', () => {
  it('hitungan tetap pakai dasar, skenario bonus terpisah dan persennya bisa diubah', () => {
    click('.period-option');
    setValue('#allowance', '700000');
    clickText('button', 'Pemasukan tidak tetap');
    expect(container.querySelector<HTMLElement>('#allowance-max')!).not.toBeNull();
    expect(container.querySelector<HTMLElement>('.bonus-card')!).toBeNull();

    setValue('#allowance-max', '800000');
    let card = container.querySelector<HTMLElement>('.bonus-card')!;
    expect(card.textContent).toContain(formatIDR(100_000));
    expect(card.textContent).toContain(formatIDR(50_000));
    expect(card.textContent).toContain(formatIDR(30_000));
    expect(card.textContent).toContain(formatIDR(20_000));
    expect(card.textContent).not.toContain('Total persen');

    setValue('#bonus-savings', '60');
    card = container.querySelector<HTMLElement>('.bonus-card')!;
    expect(card.textContent).toContain('Total persen 110%');
    expect(card.textContent).toContain(formatIDR(60_000));
    expect(container.textContent).toContain(`Total alokasi = ${formatIDR(700_000)}`);
  });
});

describe('sisa periode & tanggal tua', () => {
  const seed = (extra: Record<string, unknown>) => {
    window.localStorage.setItem('kalkulator-duitmu:v1:tester', JSON.stringify({ version: 1, ...extra }));
    unmount?.();
    unmount = mountApp(container);
  };

  it('sisa uang jajan periode lalu disapu ke pot Tabungan akhir periode', () => {
    const prevWeek = periodRange('week', addDays(periodRange('week').start, -1));
    seed({
      mode: 'week',
      allowance: 700_000,
      periodKey: prevWeek.startISO,
      endSavings: 10_000,
      expenses: [
        { id: 'e1', date: prevWeek.startISO, categoryId: 'makan', note: '', amount: 150_000 },
      ],
    });

    const makanCard = [...container.querySelectorAll<HTMLElement>('.alloc-cards .wallet')].find((c) =>
      c.textContent?.includes('Makan'),
    )!;
    expect(makanCard.querySelector<HTMLInputElement>('input')!.value).toBe('210.000');

    const pot = container.querySelector<HTMLElement>('[aria-label="Tabungan akhir periode"]')!;
    expect(pot.textContent).toContain(formatIDR(560_000));
    expect(pot.textContent).toContain('otomatis dicatat ke riwayat');
    const totalAset = container.querySelector<HTMLElement>('.aset-card')!.textContent;
    expect(totalAset).not.toContain(formatIDR(490_000));
  });

  it('pot tabungan tampil walau belum ada sisa', () => {
    seed({ mode: 'week', allowance: 700_000, periodKey: periodRange('week').startISO });
    const pot = container.querySelector<HTMLElement>('[aria-label="Tabungan akhir periode"]')!;
    expect(pot.textContent).toContain(formatIDR(0));
    expect(pot.textContent).toContain('Belum ada sisa');
  });

  it('pengguna dapat memindahkan saldo dari tabungan akhir periode ke dompet lain', () => {
    seed({
      endSavings: 100_000,
    });

    const endSavingsCard = [...container.querySelectorAll<HTMLElement>('.card')].find((c) =>
      c.textContent?.includes('Tabungan Akhir Periode') && c.classList.contains('aset-card'),
    )!;
    expect(endSavingsCard.textContent).toContain('100.000');

    // Buka formulir pemindahan saldo
    clickText('.btn-transfer-savings', 'Pindahkan Saldo ke Dompet');
    expect(container.querySelector<HTMLElement>('.transfer-form-card')!).toBeTruthy();

    // Pilih dompet tujuan pemindahan (wallet-ewallet)
    setSelect('#tf-dest-wallet', 'wallet-ewallet');
    setValue('#tf-end-savings-amt', '40000');

    // Konfirmasi pemindahan
    clickText('.btn-confirm-transfer', 'Konfirmasi Pindahkan');

    // Saldo Tabungan Akhir Periode berkurang: 100.000 - 40.000 = 60.000
    expect(endSavingsCard.textContent).toContain('60.000');

    // Saldo E-wallet bertambah menjadi 40.000
    const ewalletInput = container.querySelector<HTMLInputElement>('#w-bal-wallet-ewallet')!;
    expect(ewalletInput.value).toBe('40.000');
  });

  it('kartu uang tanggal tua menawarkan rencana alokasi dan hilang setelah diterapkan', () => {
    const period = periodRange('week');
    const elapsed = daysBetween(period.start, new Date()) + 1;
    const spent = 100_000 * elapsed + 40_000;
    seed({
      mode: 'week',
      allowance: 700_000,
      periodKey: period.startISO,
      expenses: [{ id: 'e-late', date: toISO(new Date()), categoryId: 'makan', note: 'boros', amount: spent }],
    });

    const card = container.querySelector<HTMLElement>('.late-card')!;
    expect(card.textContent).toContain('Uang tanggal tua');
    expect(card.textContent).toContain('Terapkan rencana alokasi');

    click('.late-card .btn');
    expect(container.querySelector<HTMLElement>('.late-card')!).toBeNull();
    expect(container.querySelector('.toast')?.textContent).toContain('Alokasi diperbarui');
    const allocNames = [...container.querySelectorAll('.alloc-cards .wallet h3')].map((h) => h.textContent);
    expect(allocNames).toContain('Makan & minum');
    expect(allocNames).not.toContain('Nongkrong & ngopi');
  });
});

describe('peringatan, tips & gaya hidup', () => {
  const seed = (extra: Record<string, unknown>) => {
    window.localStorage.setItem('kalkulator-duitmu:v1:tester', JSON.stringify({ version: 1, ...extra }));
    unmount?.();
    unmount = mountApp(container);
  };

  it('kartu peringatan tampil saat kategori lewat alokasi dan bisa ditutup', () => {
    seed({
      mode: 'week',
      allowance: 700_000,
      periodKey: periodRange('week').startISO,
      expenses: [
        { id: 'e1', date: toISO(new Date()), categoryId: 'nongkrong', note: 'nongkrong', amount: 120_000 },
      ],
    });

    const card = container.querySelector<HTMLElement>('.alert-card')!;
    expect(card.textContent).toContain('Peringatan');
    expect(card.textContent).toContain('Nongkrong');
    expect(card.textContent).toContain('kelebihan');

    click('.alert-dismiss');
    expect(container.querySelector<HTMLElement>('.alert-card')!).toBeNull();
    expect(container.textContent).toContain('Hasil alokasi');
  });

  it('tanpa pelanggaran tidak ada kartu peringatan', () => {
    seed({
      mode: 'week',
      allowance: 700_000,
      periodKey: periodRange('week').startISO,
      expenses: [{ id: 'e1', date: toISO(new Date()), categoryId: 'makan', note: 'nasi', amount: 50_000 }],
    });
    expect(container.querySelector<HTMLElement>('.alert-card')!).toBeNull();
  });

  it('tips hemat muncul dari pola belanja', () => {
    seed({
      mode: 'week',
      allowance: 700_000,
      periodKey: periodRange('week').startISO,
      expenses: [
        { id: 'e1', date: toISO(new Date()), categoryId: 'nongkrong', note: 'ngopi', amount: 150_000 },
      ],
    });
    const tips = container.querySelector<HTMLElement>('.tip-list')!;
    expect(tips.textContent).toContain('Nongkrong & ngopi');
    expect(tips.textContent).toContain('pangkas 20%');
  });

  it('gaya hidup hemat diterapkan lalu ditumpuk saat ganti profil', () => {
    click('.period-option');
    setValue('#allowance', '700000');

    const before = formatIDR(Math.round(700_000 * 0.15));
    expect(container.textContent).toContain(before);

    // Buka modal gaya hidup
    click('.btn-open-lifestyle');
    const hematOption = [...container.querySelectorAll<HTMLElement>('.lifestyle-option-btn')].find((b) =>
      b.textContent?.includes('Hemat'),
    )!;
    expect(hematOption).toBeTruthy();
    flushSync(() => { hematOption.click(); });
    click('.btn-save-lifestyle');

    expect(container.textContent).toContain('Gaya hidup aktif: Hemat');
    const after = formatIDR(62_500);
    expect(container.textContent).toContain(after);

    // Ganti profil ke Kos -> gaya hidup diterapkan ulang di atas dasar profil
    clickText('button', 'Periode: 1 Minggu');
    clickText('.profile-chip', 'Tinggal di Kos');
    clickText('button', 'Batal');

    expect(container.textContent).toContain('Gaya hidup aktif: Hemat');
    const stacked = formatIDR(29_000);
    expect(container.textContent).toContain(stacked);
  });

  it('memilih gaya hidup langsung dari dropdown mengubah opsi terpilih dan tombol terapkan', () => {
    click('.period-option');
    setValue('#allowance', '700000');

    const select = container.querySelector<HTMLSelectElement>('#lifestyle-choice')!;
    expect(select).toBeTruthy();
    expect(select.value).toBe('seimbang');

    select.value = 'hemat';
    flushSync(() => { select.dispatchEvent(new window.Event('change', { bubbles: true })); });

    const applyBtn = container.querySelector<HTMLButtonElement>('.btn-apply-lifestyle')!;
    expect(applyBtn.disabled).toBe(false);
    click('.btn-apply-lifestyle');

    expect(container.querySelector<HTMLSelectElement>('#lifestyle-choice')!.value).toBe('hemat');
    expect(container.textContent).toContain('Gaya hidup aktif: Hemat');
  });
});

describe('fase 5: dana darurat, dana musiman, terbalik, bagaimana kalau', () => {
  const seed = (extra: Record<string, unknown>) => {
    window.localStorage.setItem('kalkulator-duitmu:v1:tester', JSON.stringify({ version: 1, ...extra }));
    unmount?.();
    unmount = mountApp(container);
  };

  const card = (section: string, title: string) =>
    [...container.querySelectorAll<HTMLElement>(`${section} .card`)].find((item) => item.textContent?.includes(title))!;

  it('dana musiman: tambah, isi target & tanggal, setor dari e-wallet, lalu hapus', () => {
    seed({
      mode: 'week',
      allowance: 700_000,
      periodKey: periodRange('week').startISO,
      wallets: [
        { id: 'wallet-rekening', name: 'Rekening bank', balance: 100_000 },
        { id: 'wallet-ewallet', name: 'E-wallet', balance: 0 },
        { id: 'wallet-tunai', name: 'Tunai', balance: 0 },
      ],
    });

    clickText('#nav-tabungan button', '+ Tambah dana musiman');
    const name = container.querySelector<HTMLElement>('[aria-label="Nama dana musiman"]')!;
    expect(name).toBeTruthy();
    const item = name.closest('article')!;

    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
    const setNative = (input: Element | null, value: string) => {
      setter.call(input, value);
      flushSync(() => { input!.dispatchEvent(new Event('input', { bubbles: true })); });
    };

    const targetLabel = [...item.querySelectorAll<HTMLElement>('label')].find((label) => label.textContent === 'Target (Rp)')!;
    setNative(targetLabel.nextElementSibling, '200000');

    const due = item.querySelector<HTMLInputElement>('input[type="date"]')!;
    setNative(due, '2027-03-01');
    expect(due.value).toBe('2027-03-01');

    setNative(item.querySelector<HTMLElement>('[placeholder="Nominal setoran"]')!, '50000');
    clickText('#nav-tabungan button', 'Setor');

    const section = container.querySelector<HTMLElement>('[aria-label="Nama dana musiman"]')!.closest('section')!;
    expect(section.textContent).toContain(`${formatIDR(50_000)} / ${formatIDR(200_000)}`);
    expect(section.textContent).toContain(`setoran tercatat ${formatIDR(50_000)}`);
    expect(section.textContent).toContain('hari lagi');

    const tx = [...container.querySelectorAll<HTMLElement>('#nav-catat .tx')].find((li) =>
      li.textContent?.includes('Setoran Dana 1'),
    )!;
    expect(tx).toBeTruthy();

    const hapus = [...container.querySelectorAll('[aria-label="Nama dana musiman"]')][0]
      .closest('article')!
      .querySelectorAll('button');
    const deleteButton = [...hapus].find((button) => button.textContent?.includes('Hapus'))!;
    flushSync(() => { deleteButton.click(); });
    expect(container.querySelector<HTMLElement>('[aria-label="Nama dana musiman"]')!).toBeNull();
  });

  it('kalkulator terbalik menghitung setoran dari target dan tenggat', () => {
    click('.period-option');
    click('.fab:not(.fab-theme)');
    clickText('.calc-pop button', 'Terbalik');

    setValue('#rev-target', '1200000');
    setValue('#rev-saved', '200000');
    setValue('#rev-months', '10');

    const pop = container.querySelector<HTMLElement>('.calc-pop')!;
    expect(pop.textContent).toContain(formatIDR(1_000_000));
    expect(pop.textContent).toContain('Setoran per bulan');
    expect(pop.textContent).toContain(formatIDR(100_000));
    expect(pop.textContent).toContain('Setoran per hari');
    expect([...pop.querySelectorAll('button')].some((button) => button.textContent?.includes('Pakai angka'))).toBe(
      false,
    );

    clickText('.calc-pop button', 'Standar');
    expect(container.querySelector<HTMLElement>('.calc-keys')!).not.toBeNull();
    expect(container.querySelector<HTMLElement>('.calc-display')!).not.toBeNull();
  });

  it('kartu bagaimana kalau mensimulasikan skenario tanpa mengubah data', () => {
    seed({
      mode: 'week',
      allowance: 700_000,
      periodKey: periodRange('week').startISO,
      expenses: [{ id: 'e1', date: toISO(new Date()), categoryId: 'makan', note: '', amount: 140_000 }],
    });

    const scenario = card('#nav-analisis', 'Bagaimana Kalau');
    expect(scenario.textContent).toContain(formatIDR(700_000));
    expect(scenario.textContent).toContain('simulasi saja');

    setSelect('#whatif-allowance', '30');
    expect(card('#nav-analisis', 'Bagaimana Kalau').textContent).toContain(formatIDR(910_000));

    expect(container.querySelector<HTMLInputElement>('#allowance')!.value).not.toBe('910.000');
  });
});

describe('fase 6: bukti catat cepat, skor kesehatan, tantangan, .ics, salin laporan', () => {
  const seed = (extra: Record<string, unknown>) => {
    window.localStorage.setItem('kalkulator-duitmu:v1:tester', JSON.stringify({ version: 1, ...extra }));
    unmount?.();
    unmount = mountApp(container);
  };

  it('form catat cepat punya pilihan bukti foto khusus mode pengeluaran', async () => {
    Object.defineProperty(window, 'scrollY', { value: 120, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));

    clickText('.section-nav-actions button', '+ Pengeluaran');
    expect(container.querySelector<HTMLElement>('.quick-pop #qk-receipt')!).not.toBeNull();

    clickText('.section-nav-actions button', '+ Pemasukan');
    expect(container.querySelector<HTMLElement>('.quick-pop #qk-receipt')!).toBeNull();
    expect(container.querySelector<HTMLElement>('.quick-pop #qk-source')!).not.toBeNull();

    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

  it('kartu skor kesehatan tampil di Analisis dengan 4 indikator', () => {
    seed({ mode: 'week', allowance: 700_000, periodKey: periodRange('week').startISO });
    const card = container.querySelector<HTMLElement>('#nav-analisis [aria-label="Skor kesehatan keuangan"]')!;
    expect(card.textContent).toContain('Skor Kesehatan Keuangan');
    expect(card.textContent).toContain('/100');
    for (const label of ['Rasio tabungan', 'Cadangan tabungan', 'Beban kewajiban', 'Kepatuhan alokasi']) {
      expect(card.textContent).toContain(label);
    }
  });

  it('kartu tantangan hemat menampilkan target 80% uang jajan', () => {
    seed({
      mode: 'week',
      allowance: 700_000,
      periodKey: periodRange('week').startISO,
      expenses: [{ id: 'e1', date: toISO(new Date()), categoryId: 'makan', note: '', amount: 300_000 }],
    });
    const card = container.querySelector<HTMLElement>('#nav-beranda [aria-label="Tantangan Hemat"]')!;
    expect(card.textContent).toContain('Tantangan Hemat');
    expect(card.textContent).toContain(formatIDR(700_000 * 0.8));
    expect(card.textContent).toContain('0 poin');
    expect(card.textContent).not.toContain('Kelebihan');
    expect(card.querySelector<HTMLElement>('[role="progressbar"]')!).not.toBeNull();
  });

  it('tombol Ekspor .ics mengunduh kalender tagihan', () => {
    seed({
      mode: 'week',
      allowance: 700_000,
      periodKey: periodRange('week').startISO,
      bills: [{ id: 'b1', name: 'Listrik', amount: 100_000, dueDay: 20 }],
    });
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:test');
    globalThis.URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => { });

    clickText('#nav-kewajiban button', 'Ekspor .ics');

    expect(container.querySelector('.toast')?.textContent).toContain('Kalender kewajiban diunduh');
    expect(globalThis.URL.createObjectURL).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    clickSpy.mockRestore();
  });

  it('laporan bulanan bisa disalin ke clipboard', async () => {
    seed({ mode: 'week', allowance: 700_000, periodKey: periodRange('week').startISO });
    const writeText = vi.fn(async (_text) => undefined);
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });

    const button = [...container.querySelectorAll<HTMLElement>('#nav-laporan button')].find((item) =>
      item.textContent?.includes('Salin ringkasan'),
    )!;
    flushSync(() => { button.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(container.querySelector('.toast')?.textContent).toContain('Ringkasan laporan disalin');
    expect(writeText.mock.calls[0][0]).toContain('Laporan ');
    expect(writeText.mock.calls[0][0]).toContain('Uang jajan: ');
    expect(writeText.mock.calls[0][0]).toContain('Pengeluaran: ');
  });

  it('kartu Laporkan Masalah menyalin template laporan ke clipboard', async () => {
    const writeText = vi.fn(async (_text) => undefined);
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });

    setSelect('#issue-type', 'Saran');
    const form = container.querySelector<HTMLElement>('[aria-label="Laporkan Masalah"]')!;
    setValue('#issue-page', 'Dompet');
    const message = container.querySelector<HTMLInputElement>('#issue-message')!;
    const areaSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')!.set!;
    areaSetter.call(message, 'Tombol setor tidak muncul di HP.');
    flushSync(() => { message.dispatchEvent(new Event('input', { bubbles: true })); });

    const button = [...form.querySelectorAll<HTMLElement>('button')].find((item) => item.textContent === 'Salin laporan')!;
    flushSync(() => { button.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await new Promise((resolve) => setTimeout(resolve, 0));

    const text = writeText.mock.calls[0][0];
    expect(text).toContain('[Saran] My Wallet');
    expect(text).toContain('Browser: ');
    expect(text).toContain('Halaman: Dompet');
    expect(text).toContain('Pesan: Tombol setor tidak muncul di HP.');
    expect(container.querySelector('.toast')?.textContent).toContain('Laporan disalin');
  });

  it('pengeluaran kategori tabungan dan dana darurat memotong saldo Tabungan akhir periode', () => {
    seed({
      endSavings: 500_000,
    });

    // Catat pengeluaran kategori dana darurat
    setValue('#exp-note', 'Beli obat darurat');
    setSelect('#exp-cat', 'dana-darurat');
    setValue('#exp-amount', '150000');
    setSelect('#exp-wallet', 'wallet-tunai');
    const expForm = container.querySelector<HTMLInputElement>('#exp-note')!.closest('form')!;
    flushSync(() => { expForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

    // Saldo pot berkurang: 500.000 - 150.000 = 350.000
    const pot = container.querySelector<HTMLElement>('[aria-label="Tabungan akhir periode"]')!;
    expect(pot.textContent).toContain(formatIDR(350_000));

    // Hapus catatan pengeluaran, saldo pot kembali pulih
    clickText('.tx-actions button', 'Hapus');
    expect(pot.textContent).toContain(formatIDR(500_000));
  });

  it('pembayaran tagihan dan utang dapat memotong saldo dompet yang dipilih', () => {
    seed({
      wallets: [
        { id: 'w-test', name: 'GoPay', balance: 400_000 },
      ],
      bills: [
        { id: 'b-test', name: 'Paket Data', amount: 100_000, dueDay: 15 },
      ],
      debts: [
        { id: 'd-test', name: 'Kasbon', total: 200_000, paid: 0, installment: 50_000, dueDay: 20 },
      ],
    });

    // Bayar tagihan via GoPay
    clickText('.ob-row button', 'Bayar');
    setSelect('#pay-source-b-test', 'wallet:w-test');
    clickText('button', 'Konfirmasi Bayar');

    // Tagihan lunas dan toast via GoPay tampil
    expect(container.textContent).toContain('Lunas bulan ini');
    expect(container.querySelector('.toast')?.textContent).toContain('via GoPay');

    // Bayar angsuran utang via GoPay
    const debtRow = [...container.querySelectorAll<HTMLElement>('.ob-row')].find((row) => row.textContent?.includes('Kasbon'))!;
    const debtPayBtn = [...debtRow.querySelectorAll<HTMLElement>('button')].find((btn) => btn.textContent === 'Bayar angsuran')!;
    flushSync(() => { debtPayBtn.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    setSelect('#debt-source-d-test', 'wallet:w-test');
    clickText('button', 'Konfirmasi Bayar');

    // Sisa utang berkurang dan toast via GoPay tampil
    expect(container.textContent).toContain('150.000');
    expect(container.querySelector('.toast')?.textContent).toContain('via GoPay');
  });

  it('pencatatan pengeluaran dapat memilih sumber dompet/e-wallet dan memotong saldonya', () => {
    seed({
      wallets: [
        { id: 'w-test', name: 'GoPay', balance: 250_000 },
      ],
      expenses: [],
    });

    const gopayInput = container.querySelector<HTMLInputElement>('#w-bal-w-test')!;
    expect(gopayInput.value).toBe('250.000');

    // Catat pengeluaran dengan dompet GoPay
    setValue('#exp-amount', '50000');
    setValue('#exp-note', 'Kopi Kenangan');
    setSelect('#exp-wallet', 'w-test');
    clickText('button', 'Catat pengeluaran');

    // Pengeluaran tercatat dan menampilkan GoPay
    expect(container.textContent).toContain('Kopi Kenangan');
    expect(container.textContent).toContain('GoPay');

    // Saldo GoPay terpotong menjadi 200.000
    expect(gopayInput.value).toBe('200.000');

    // Hapus pengeluaran dan saldo GoPay kembali menjadi 250.000
    clickText('.tx-actions button', 'Hapus');
    expect(gopayInput.value).toBe('250.000');
  });

  it('modal catat cepat mengangkat topbar saat scroll di atas agar bar halaman ada di bawahnya', () => {
    click('.period-option');
    const topbar = container.querySelector<HTMLElement>('.topbar')!;
    const navSlot = container.querySelector<HTMLElement>('#slot-section-nav')!;
    click('.topbar-quick-wrapper .btn-quick-expense');
    expect(topbar.classList.contains('has-active-quick')).toBe(true);
    expect(navSlot.classList.contains('has-active-quick')).toBe(false);
    expect(container.querySelector<HTMLElement>('.quick-pop')!).not.toBeNull();
    click('#btn-close-quick');
    expect(topbar.classList.contains('has-active-quick')).toBe(false);
  });

  it('mode alokasi manual mempertahankan angka saat pindah dan tidak menimpa saku saat jatah diubah', () => {
    click('.period-option');
    setValue('#allowance', '200000');
    const makanBefore = container.querySelector<HTMLInputElement>('#alloc-makan')!.value;
    expect(makanBefore).not.toBe('0');

    click('#btn-alloc-mode-manual');
    expect(loadState().allocationMode).toBe('manual');
    const makanAfterSwitch = container.querySelector<HTMLInputElement>('#alloc-makan')!.value;
    expect(makanAfterSwitch).toBe(makanBefore);

    // Ubah jatah periode di mode manual tidak boleh menimpa nilai kartu saku
    setValue('#allowance', '300000');
    expect(container.querySelector<HTMLInputElement>('#alloc-makan')!.value).toBe(makanBefore);
    expect(container.querySelector<HTMLElement>('.alloc-manual-summary')!.textContent).toContain('Sisa belum dibagi');

    // Edit satu kartu saku secara manual
    setValue('#alloc-makan', '50000');
    expect(loadState().manualAllocations?.makan).toBe(50_000);
  });

  it('tema default adalah mywallet serta mendukung Coin Amber dan Ocean Sapphire', () => {
    click('.period-option');
    expect(document.documentElement.dataset.colorTheme).toBe('mywallet');
    expect(loadState().colorTheme).toBe('mywallet');

    click('#nav-pengaturan');
    const amberBtn = container.querySelector<HTMLElement>('.theme-card-option[data-theme="amber"]')!;
    expect(amberBtn).not.toBeNull();
    flushSync(() => { amberBtn.click(); });
    expect(document.documentElement.dataset.colorTheme).toBe('amber');
    expect(loadState().colorTheme).toBe('amber');

    const sapphireBtn = container.querySelector<HTMLElement>('.theme-card-option[data-theme="sapphire"]')!;
    expect(sapphireBtn).not.toBeNull();
    flushSync(() => { sapphireBtn.click(); });
    expect(document.documentElement.dataset.colorTheme).toBe('sapphire');
    expect(loadState().colorTheme).toBe('sapphire');
  });

  it('tata letak baru Beranda/Analisis/Data, halaman Pengaturan, dan tombol Petunjuk berjalan baik', () => {
    click('.period-option');
    // Beranda: Kartu Saku di kolom kanan
    expect(container.querySelector('.beranda-col-side #slot-wallet-cards')).not.toBeNull();
    // Analisis: Bulan Ini vs Bulan Lalu dan Bagaimana Kalau berdampingan
    expect(container.querySelector('#nav-analisis .split-grid-2 #slot-monthcompare')).not.toBeNull();
    expect(container.querySelector('#nav-analisis .split-grid-2 #slot-whatif')).not.toBeNull();
    // Data: PWA & FAQ dihapus, Laporkan Masalah & Catatan Aktivitas berdampingan
    expect(container.querySelector('#slot-pwa')).toBeNull();
    expect(container.querySelector('#slot-faq')).toBeNull();
    expect(container.querySelector('#nav-data .split-grid-2 #slot-report-issue')).not.toBeNull();
    expect(container.querySelector('#nav-data .split-grid-2 #slot-activity')).not.toBeNull();
    // Pengaturan: ada Background, Tema, dan Keamanan Akun
    expect(container.querySelector('#nav-pengaturan #slot-settings-bg')).not.toBeNull();
    expect(container.querySelector('#nav-pengaturan #slot-theme-picker')).not.toBeNull();
    expect(container.querySelector('#nav-pengaturan #slot-account-security')).not.toBeNull();
    // Petunjuk (ikon lampu) membuka balon chat tutorial
    click('#btn-page-guide');
    expect(container.querySelector('.tour-bubble-wrap')).not.toBeNull();
  });
});
