import type { AppState } from '../types/finance';
import { isPocketCategory } from './allocation';
import { formatIDR, todayISO } from './money';

export interface ParsedWhatsAppTx {
  kind: 'expense' | 'income';
  amount: number;
  note: string;
  categoryId: string;
  source: string;
  date: string;
}

const EXPENSE_KEYWORDS = [
  'keluar',
  'pengeluaran',
  'beli',
  'bayar',
  'jajan',
  'makan',
  'minum',
  'bensin',
  'ongkir',
  'kopi',
  'expense',
  'spend',
  'spent',
];

const INCOME_KEYWORDS = [
  'masuk',
  'pemasukan',
  'dapat',
  'terima',
  'gaji',
  'bonus',
  'uang saku',
  'transfer masuk',
  'income',
];

const CATEGORY_HINTS: Array<{ keywords: string[]; id: string }> = [
  { keywords: ['makan', 'minum', 'nasi', 'mie', 'bakso', 'kopi', 'teh', 'snack', 'kantin', 'sarapan', 'lunch'], id: 'makan' },
  { keywords: ['bensin', 'transport', 'ojol', 'gojek', 'grab', 'angkot', 'bus', 'parkir', 'tol', 'kereta'], id: 'transport' },
  { keywords: ['pulsa', 'kuota', 'paket data', 'internet', 'wifi'], id: 'pulsa' },
  { keywords: ['nongkrong', 'ngopi', 'cafe', 'bioskop', 'nonton', 'game', 'hiburan'], id: 'nongkrong' },
  { keywords: ['langganan', 'netflix', 'spotify', 'youtube', 'icloud'], id: 'langganan' },
  { keywords: ['darurat', 'obat', 'dokter', 'klinik', 'rumah sakit'], id: 'dana-darurat' },
  { keywords: ['tabung', 'nabung', 'simpan', 'investasi'], id: 'tabungan' },
];

export function parseIndonesianAmount(raw: string): number {
  const clean = raw.trim().toLowerCase();
  const match = clean.match(/(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k)?\b/);
  if (!match) return 0;

  let numStr = match[1];
  const unit = match[2] ?? '';

  if (unit === 'jt' || unit === 'juta') {
    numStr = numStr.replace(',', '.');
    return Math.round(Number(numStr) * 1_000_000);
  }
  if (unit === 'rb' || unit === 'ribu' || unit === 'k') {
    numStr = numStr.replace(',', '.');
    return Math.round(Number(numStr) * 1_000);
  }

  // Tanpa satuan: anggap titik/koma sebagai pemisah ribuan bila diikuti 3 digit
  if (/^\d{1,3}([.,]\d{3})+$/.test(numStr)) {
    return Number(numStr.replace(/[.,]/g, ''));
  }
  return Math.round(Number(numStr.replace(',', '.')));
}

export function parseWhatsAppMessage(
  message: string,
  state?: Pick<AppState, 'categories' | 'allocationMode'>,
  dateISO: string = todayISO(),
): ParsedWhatsAppTx | null {
  const trimmed = message.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();

  const amountMatch = lower.match(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)*\s*(?:jt|juta|rb|ribu|k)?)\b/);
  if (!amountMatch) return null;

  const amount = parseIndonesianAmount(amountMatch[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const isIncome = INCOME_KEYWORDS.some((kw) => lower.includes(kw));
  const isExpense = EXPENSE_KEYWORDS.some((kw) => lower.includes(kw));
  const kind: 'expense' | 'income' = isIncome && !isExpense ? 'income' : 'expense';

  const noteCleaned = trimmed
    .replace(amountMatch[0], '')
    .replace(/^\s*(keluar|pengeluaran|masuk|pemasukan|catat|jajan|beli|bayar|expense|income)\b[:\s-]*/i, '')
    .replace(/^[:\s-]+|[:\s-]+$/g, '')
    .trim();

  let categoryId = 'makan';
  const categories = state?.categories ?? [];
  for (const hint of CATEGORY_HINTS) {
    if (hint.keywords.some((kw) => lower.includes(kw))) {
      const exists = categories.length === 0 || categories.some((c) => c.id === hint.id);
      if (exists) {
        categoryId = hint.id;
        break;
      }
    }
  }
  if (categories.length > 0 && !categories.some((c) => c.id === categoryId)) {
    const fallback = categories.find((c) => isPocketCategory(c)) ?? categories[0];
    categoryId = fallback?.id ?? 'makan';
  }

  return {
    kind,
    amount,
    note: noteCleaned || (kind === 'income' ? 'Pemasukan via WhatsApp' : 'Pengeluaran via WhatsApp'),
    categoryId,
    source: noteCleaned || (lower.includes('transfer') ? 'Transfer' : 'Uang Lembaran'),
    date: dateISO,
  };
}

export function normalizeWaPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const cleanPhone = normalizeWaPhone(phone);
  const encoded = encodeURIComponent(text);
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildDailyWaSummary(
  state: Pick<AppState, 'allowance' | 'expenses' | 'incomes'>,
  today: string = todayISO(),
): string {
  const spentToday = state.expenses
    .filter((e) => e.date === today)
    .reduce((sum, e) => sum + e.amount, 0);
  const incomeToday = state.incomes
    .filter((i) => i.date === today)
    .reduce((sum, i) => sum + i.amount, 0);
  return [
    `Ringkasan My Wallet (${today})`,
    `Pengeluaran hari ini: ${formatIDR(spentToday)}`,
    `Pemasukan hari ini: ${formatIDR(incomeToday)}`,
    `Jatah periode: ${formatIDR(state.allowance)}`,
    '',
    'Format catat cepat: "keluar 15rb makan siang" atau "masuk 100rb uang saku"',
  ].join('\n');
}
