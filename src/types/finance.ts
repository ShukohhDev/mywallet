export type PeriodMode = 'week' | 'month';
export type ThemeMode = 'light' | 'dark';
export type ColorTheme = 'mywallet' | 'amber' | 'sapphire' | 'emerald' | 'sage' | 'nordic';
export type AllocationMode = 'auto' | 'manual';
export type Language = 'id' | 'en';
export type CategoryKind = 'harian' | 'keinginan' | 'tabungan';
export type LifestyleId = 'hemat' | 'seimbang' | 'santai';
export type ProfileId = 'tinggal-rumah' | 'kos';
export type ViewGranularity = 'day' | 'week' | 'month' | 'year';
export type ChartType = 'bar' | 'line' | 'donut' | 'category';

export interface WishlistItem {
  id: string;
  name: string;
  price: number;
  saved: number;
}

export interface SeasonalFund {
  id: string;
  name: string;
  target: number;
  saved: number;
  dueDate?: string;
}

export interface Debt {
  id: string;
  name: string;
  total: number;
  paid: number;
  installment: number;
  dueDay: number;
}

export interface Bill {
  id: string;
  name: string;
  amount: number;
  dueDay: number;
  lastPaid?: string;
  paidThisMonth?: number;
}

export interface Category {
  id: string;
  name: string;
  ratio: number;
  builtin?: boolean;
  color: string;
  optional?: boolean;
  off?: boolean;
  baseRatio?: number;
  kind?: CategoryKind;
}

export interface Wallet {
  id: string;
  name: string;
  balance: number;
}

export interface Expense {
  id: string;
  date: string;
  categoryId: string;
  note: string;
  amount: number;
  goalId?: string;
  wishlistId?: string;
  seasonalId?: string;
  receiptId?: string;
  walletId?: string;
}

export type IncomeDestination =
  | { kind: 'jajan' }
  | { kind: 'pot' }
  | { kind: 'wallet'; walletId: string };

export interface Income {
  id: string;
  date: string;
  source: string;
  amount: number;
  generated?: boolean;
  receiptId?: string;
  destination?: IncomeDestination;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
  deposit: number;
  targetAge: number;
  primary: boolean;
  active: boolean;
}

export interface EndSavingsHistoryEntry {
  id: string;
  periodLabel: string;
  mode: PeriodMode;
  startDate: string;
  endDate: string;
  amount: number;
  date: string;
}

export interface SweepCategoryBreakdown {
  categoryId: string;
  categoryName: string;
  allocated: number;
  spent: number;
  diff: number;
}

export interface SweepSummary {
  totalSurplus: number;
  totalOverspent: number;
  netSwept: number;
  breakdown: SweepCategoryBreakdown[];
}

export interface AppState {
  version: number;
  mode: PeriodMode | null;
  allowance: number;
  allocationMode?: AllocationMode;
  manualAllocations?: Record<string, number>;
  incomeVar: boolean;
  allowanceMax: number;
  bonusSplit: Record<string, number>;
  profile: ProfileId | string;
  lifestyle: LifestyleId | string;
  categories: Category[];
  profileCategories: Record<string, Category[]>;
  expenses: Expense[];
  incomes: Income[];
  goals: Goal[];
  wishlist: Array<{ id: string; name: string; price: number; saved: number }>;
  seasonal: Array<{ id: string; name: string; target: number; saved: number; dueDate?: string }>;
  debts: Array<{ id: string; name: string; total: number; paid: number; installment: number; dueDay: number }>;
  bills: Array<{ id: string; name: string; amount: number; dueDay: number; lastPaid?: string; paidThisMonth?: number }>;
  wallets: Wallet[];
  currentAge: number;
  theme: ThemeMode;
  colorTheme: ColorTheme;
  activity: Array<{ id: string; ts: number; kind: 'pemasukan' | 'pengeluaran' | 'login' | 'logout'; text: string }>;
  endSavings: number;
  endSavingsTargetWalletId: string;
  endSavingsHistory: EndSavingsHistoryEntry[];
  periodKey: string;
  shoppingList: Array<{ id: string; name: string; estimatedPrice: number; checked: boolean; categoryId?: string }>;
  backgroundUrl?: string;
  backgroundDim?: number;
  backgroundBlur?: number;
  whatsappPhone?: string;
}
