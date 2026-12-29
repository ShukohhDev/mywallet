import type { AllocationMode, AppState, Category, CategoryKind, ColorTheme, EndSavingsHistoryEntry, Expense, Goal, Income, IncomeDestination, PeriodMode, Wallet } from '../types/finance';
import { initialState, defaultCategories, defaultWallets, syncEndSavingsWallet, END_SAVINGS_WALLET_ID, PULSA_CATEGORY, CICILAN_CATEGORY, TAGIHAN_CATEGORY } from './state';
import { migrateProfileId, isProfileId } from './profiles';
import { currentUser } from './auth';
import { MAX_ACTIVITY, type ActivityItem, type ActivityKind } from './activity';
import { sanitizeBonusSplit } from './bonus';
import { isLifestyleId } from './lifestyles';

const STORAGE_BASE = 'kalkulator-duitmu:v1';

function stateKey(): string {
  const user = currentUser();
  return user ? `${STORAGE_BASE}:${user}` : STORAGE_BASE;
}

export function isColorTheme(value: unknown): value is ColorTheme {
  return (
    value === 'mywallet' ||
    value === 'amber' ||
    value === 'sapphire' ||
    value === 'emerald' ||
    value === 'sage' ||
    value === 'nordic'
  );
}

function sanitizeManualAllocations(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value as UnknownRec)) {
    const amount = Math.round(num(v, -1));
    if (k && Number.isFinite(amount) && amount >= 0) {
      out[k] = amount;
    }
  }
  return out;
}

function isPeriodMode(value: unknown): value is PeriodMode {
  return value === 'week' || value === 'month';
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

type UnknownRec = Record<string, unknown>;

function sanitizeCategoryList(value: unknown): Category[] {
  if (!Array.isArray(value)) return [];
  const kinds: CategoryKind[] = ['harian', 'keinginan', 'tabungan'];
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .map((item, index) => ({
      id: str(item.id, `cat-${index}`),
      name: str(item.name, `Kategori ${index + 1}`),
      ratio: Math.max(0, num(item.ratio)),
      builtin: Boolean(item.builtin),
      color: str(item.color, '#f08c00'),
      ...(item.optional ? { optional: true } : {}),
      ...(item.off ? { off: true } : {}),
      ...(num(item.baseRatio) > 0 ? { baseRatio: num(item.baseRatio) } : {}),
      ...(kinds.includes(item.kind as CategoryKind) ? { kind: item.kind as CategoryKind } : {}),
    }));
}

function sanitizeCategories(value: unknown): Category[] {
  const list = sanitizeCategoryList(value);
  return list.length > 0 ? list : defaultCategories();
}

function normalizeRatios(categories: Category[]): Category[] {
  const sum = categories.reduce((total, category) => total + category.ratio, 0);
  if (sum <= 0 || Math.abs(sum - 1) < 1e-9) return categories;
  return categories.map((category) => ({ ...category, ratio: category.ratio / sum }));
}

function refreshBuiltins(categories: Category[]): Category[] {
  const defaults = new Map(defaultCategories().map((category) => [category.id, category]));
  return categories.map((category) => {
    const fallback = category.builtin ? defaults.get(category.id) : undefined;
    if (!fallback) return category;
    return { ...category, name: fallback.name, color: fallback.color, ...(fallback.optional ? { optional: true } : {}) };
  });
}

function migratePulsa(categories: Category[]): Category[] {
  if (categories.some((category) => category.id === PULSA_CATEGORY)) return categories;
  const pulsa = defaultCategories().find((category) => category.id === PULSA_CATEGORY);
  if (!pulsa) return categories;
  const index = categories.findIndex((category) => category.id === 'transport' && category.builtin);
  if (index >= 0) {
    const transport = categories[index];
    const next = [...categories];
    next[index] = { ...transport, ratio: transport.ratio * 0.75 };
    next.splice(index + 1, 0, { ...pulsa, ratio: transport.ratio * 0.25 });
    return normalizeRatios(next);
  }
  const next = [...categories];
  let biggest = -1;
  next.forEach((category, i) => {
    if (category.ratio > (next[biggest]?.ratio ?? -1)) biggest = i;
  });
  if (biggest >= 0 && next[biggest].ratio >= pulsa.ratio) {
    next[biggest] = { ...next[biggest], ratio: next[biggest].ratio - pulsa.ratio };
  }
  next.push(pulsa);
  return normalizeRatios(next);
}

function migrateCategories(categories: Category[]): Category[] {
  const migrated = migratePulsa(refreshBuiltins(categories));
  const missing = defaultCategories().filter(
    (category) =>
      (category.id === CICILAN_CATEGORY || category.id === TAGIHAN_CATEGORY) &&
      !migrated.some((existing) => existing.id === category.id),
  );
  return missing.length > 0 ? [...migrated, ...missing] : migrated;
}

function sanitizeExpenses(value: unknown): Expense[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .map((item, index) => ({
      id: str(item.id, `exp-${index}`),
      date: str(item.date),
      categoryId: str(item.categoryId),
      note: str(item.note),
      amount: Math.max(0, num(item.amount)),
      goalId: typeof item.goalId === 'string' && item.goalId !== '' ? item.goalId : undefined,
      wishlistId: typeof item.wishlistId === 'string' && item.wishlistId !== '' ? item.wishlistId : undefined,
      seasonalId: typeof item.seasonalId === 'string' && item.seasonalId !== '' ? item.seasonalId : undefined,
      receiptId: typeof item.receiptId === 'string' && item.receiptId !== '' ? item.receiptId : undefined,
      walletId: typeof item.walletId === 'string' && item.walletId !== '' ? item.walletId : undefined,
    }))
    .filter((item) => item.date !== '');
}

function sanitizeWishlist(value: unknown): AppState['wishlist'] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .map((item, index) => ({
      id: str(item.id, `wish-${index}`),
      name: str(item.name, 'Incaran baru').trim() || 'Incaran baru',
      price: Math.max(0, num(item.price)),
      saved: Math.max(0, num(item.saved)),
    }));
}

function sanitizeSeasonal(value: unknown): AppState['seasonal'] {
  if (!Array.isArray(value)) return [];
  const dueDate = (item: UnknownRec) => {
    const raw = str(item.dueDate);
    return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : undefined;
  };
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .map((item, index) => ({
      id: str(item.id, `season-${index}`),
      name: str(item.name, 'Dana musiman baru').trim() || 'Dana musiman baru',
      target: Math.max(0, num(item.target)),
      saved: Math.max(0, num(item.saved)),
      ...(dueDate(item) ? { dueDate: dueDate(item) } : {}),
    }));
}

function sanitizeShoppingList(value: unknown): AppState['shoppingList'] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .map((item, index) => ({
      id: str(item.id, `shop-${index}`),
      name: str(item.name, 'Barang belanjaan').trim() || 'Barang belanjaan',
      estimatedPrice: Math.max(0, num(item.estimatedPrice)),
      checked: Boolean(item.checked),
      categoryId: typeof item.categoryId === 'string' && item.categoryId !== '' ? item.categoryId : undefined,
    }));
}

function sanitizeDebts(value: unknown): AppState['debts'] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .map((item, index) => ({
      id: str(item.id, `debt-${index}`),
      name: str(item.name, 'Utang').trim() || 'Utang',
      total: Math.max(0, num(item.total)),
      paid: Math.max(0, num(item.paid)),
      installment: Math.max(0, num(item.installment)),
      dueDay: Math.min(31, Math.max(1, Math.round(num(item.dueDay, 1)))),
    }))
    .filter((item) => item.total > 0 && item.installment > 0);
}

function sanitizeBills(value: unknown): AppState['bills'] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .map((item, index) => {
      const amount = Math.max(0, num(item.amount));
      const rawPaid =
        typeof item.paidThisMonth === 'number' && Number.isFinite(item.paidThisMonth)
          ? Math.max(0, item.paidThisMonth)
          : undefined;
      return {
        id: str(item.id, `bill-${index}`),
        name: str(item.name, 'Tagihan').trim() || 'Tagihan',
        amount,
        dueDay: Math.min(31, Math.max(1, Math.round(num(item.dueDay, 1)))),
        lastPaid: typeof item.lastPaid === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.lastPaid) ? item.lastPaid : undefined,
        paidThisMonth: rawPaid !== undefined ? Math.min(amount, rawPaid) : undefined,
      };
    })
    .filter((item) => item.amount > 0);
}

function sanitizeWallets(value: unknown): Wallet[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .map((item, index) => ({
      id: str(item.id, `wallet-${index}`),
      name: str(item.name, 'Dompet').trim() || 'Dompet',
      balance: num(item.balance),
    }));
}

function sanitizeDestination(value: unknown): IncomeDestination | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as UnknownRec;
  if (raw.kind === 'jajan' || raw.kind === 'pot') return { kind: raw.kind };
  if (raw.kind === 'wallet' && typeof raw.walletId === 'string' && raw.walletId !== '') {
    return { kind: 'wallet', walletId: raw.walletId };
  }
  return undefined;
}

function sanitizeIncomes(value: unknown): Income[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .map((item, index) => ({
      id: str(item.id, `inc-${index}`),
      date: str(item.date),
      source: str(item.source),
      amount: Math.max(0, num(item.amount)),
      generated: Boolean(item.generated),
      receiptId: typeof item.receiptId === 'string' && item.receiptId !== '' ? item.receiptId : undefined,
      destination: sanitizeDestination(item.destination),
    }))
    .filter((item) => item.date !== '');
}

function sanitizeGoals(value: unknown): Goal[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .map((item, index) => ({
      id: str(item.id, `goal-${index}`),
      name: str(item.name, `Target ${index + 1}`),
      target: Math.max(0, num(item.target)),
      saved: Math.max(0, num(item.saved)),
      deposit: Math.max(0, num(item.deposit)),
      targetAge: Math.max(18, num(item.targetAge, 18)),
      primary: Boolean(item.primary),
      active: typeof item.active === 'boolean' ? item.active : true,
    }))
    .filter((item) => item.target > 0);
}

function sanitizeActivity(value: unknown): ActivityItem[] {
  if (!Array.isArray(value)) return [];
  const kinds: ActivityKind[] = ['pemasukan', 'pengeluaran', 'login', 'logout'];
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .filter((item) => kinds.includes(item.kind as ActivityKind))
    .map((item, index) => ({
      id: str(item.id, `act-${index}`),
      ts: num(item.ts),
      kind: item.kind as ActivityKind,
      text: str(item.text),
    }))
    .filter((item) => item.text !== '')
    .slice(0, MAX_ACTIVITY);
}

function sanitizeEndSavingsHistory(value: unknown): EndSavingsHistoryEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is UnknownRec => !!item && typeof item === 'object')
    .map((item, index) => ({
      id: str(item.id, `esh-${index}`),
      periodLabel: str(item.periodLabel, ''),
      mode: (item.mode === 'month' ? 'month' : 'week') as PeriodMode,
      startDate: str(item.startDate, ''),
      endDate: str(item.endDate, ''),
      amount: Math.max(0, num(item.amount)),
      date: str(item.date, ''),
    }))
    .filter((item) => item.amount >= 0);
}

function legacyEndSavings(data: UnknownRec): number {
  let sum = Math.max(0, num(data.pendingSavings));
  const raw = data.rollover;
  if (raw && typeof raw === 'object') {
    for (const value of Object.values(raw as UnknownRec)) {
      const amount = num(value, -1);
      if (amount > 0) sum += amount;
    }
  }
  return sum;
}

function sanitizeProfileCategories(
  raw: unknown,
  currentProfile: string,
  currentCategories: Category[],
): Record<string, Category[]> {
  const out: Record<string, Category[]> = {};
  if (raw && typeof raw === 'object') {
    for (const [key, list] of Object.entries(raw as UnknownRec)) {
      if (isProfileId(key) && Array.isArray(list) && list.length > 0) {
        out[key] = migrateCategories(sanitizeCategories(list));
      }
    }
  }
  if (currentProfile && currentCategories) {
    out[currentProfile] = currentCategories;
  }
  return out;
}

function sanitizeBgUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return undefined;
}

function sanitizeWaPhone(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(/[^\d+]/g, '').slice(0, 20);
  return cleaned || undefined;
}

export function sanitize(raw: unknown): AppState {
  const base = initialState();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as UnknownRec;
  const categories = migrateCategories(sanitizeCategories(data.categories));
  const periodKey = str(data.periodKey);
  const endSavings = Math.max(0, num(data.endSavings, legacyEndSavings(data)));
  const endSavingsTargetWalletId =
    typeof data.endSavingsTargetWalletId === 'string' && data.endSavingsTargetWalletId.trim().length > 0
      ? data.endSavingsTargetWalletId
      : END_SAVINGS_WALLET_ID;
  const rawWallets = Array.isArray(data.wallets) ? sanitizeWallets(data.wallets) : defaultWallets();
  const wallets = syncEndSavingsWallet(rawWallets, endSavings, endSavingsTargetWalletId);
  const profile = migrateProfileId(data.profile);
  const profileCategories = sanitizeProfileCategories(data.profileCategories, profile, categories);
  const allocationMode: AllocationMode = data.allocationMode === 'manual' ? 'manual' : 'auto';
  const state: AppState = {
    version: 1,
    mode: isPeriodMode(data.mode) ? data.mode : null,
    allowance: Math.max(0, num(data.allowance)),
    allocationMode,
    manualAllocations: sanitizeManualAllocations(data.manualAllocations),
    incomeVar: data.incomeVar === true,
    allowanceMax: Math.max(0, num(data.allowanceMax)),
    bonusSplit: sanitizeBonusSplit(data.bonusSplit) as unknown as Record<string, number>,
    profile,
    lifestyle: isLifestyleId(data.lifestyle) ? data.lifestyle : 'seimbang',
    categories,
    profileCategories,
    expenses: sanitizeExpenses(data.expenses),
    incomes: sanitizeIncomes(data.incomes),
    goals: sanitizeGoals(data.goals),
    wishlist: sanitizeWishlist(data.wishlist),
    seasonal: sanitizeSeasonal(data.seasonal),
    debts: sanitizeDebts(data.debts),
    bills: sanitizeBills(data.bills),
    wallets,
    currentAge: Math.max(1, num(data.currentAge, base.currentAge)),
    theme: data.theme === 'dark' ? 'dark' : 'light',
    colorTheme: isColorTheme(data.colorTheme) ? data.colorTheme : 'mywallet',
    activity: sanitizeActivity(data.activity),
    endSavings,
    endSavingsTargetWalletId,
    endSavingsHistory: sanitizeEndSavingsHistory(data.endSavingsHistory),
    periodKey: /^\d{4}-\d{2}-\d{2}$/.test(periodKey) ? periodKey : '',
    shoppingList: sanitizeShoppingList(data.shoppingList),
    backgroundUrl: sanitizeBgUrl(data.backgroundUrl),
    backgroundDim: Math.min(85, Math.max(0, Math.round(num(data.backgroundDim, 45)))),
    backgroundBlur: Math.min(16, Math.max(0, Math.round(num(data.backgroundBlur, 4)))),
    whatsappPhone: sanitizeWaPhone(data.whatsappPhone),
  };
  if (state.goals.length > 0 && !state.goals.some((goal) => goal.primary)) {
    state.goals[0].primary = true;
  }
  return state;
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(stateKey());
    if (!raw) return initialState();
    return sanitize(JSON.parse(raw));
  } catch {
    return initialState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(stateKey(), JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(stateKey());
  } catch {
    // ignore
  }
}

export function exportState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}
