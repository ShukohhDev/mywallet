/**
 * TypeScript bridge untuk Rust WASM `finance-core`.
 * Jika modul WASM belum dibangun (`src/wasm/finance_core.js`), otomatis fallback
 * ke implementasi TypeScript murni agar app & Vitest tetap berjalan 100%.
 */
import type { Category, Expense, PeriodMode, SweepSummary } from '../types/finance';

export interface FinanceCoreApi {
  readonly backend: 'wasm' | 'ts-fallback';
  roundTo500(value: number): number;
  toYearly(amount: number, mode: PeriodMode): number;
  perDay(yearly: number): number;
  perWeek(yearly: number): number;
  perMonth(yearly: number): number;
  allocationAmount(allowance: number, ratio: number): number;
  compoundSavingsProjection(
    principal: number,
    monthlyDeposit: number,
    annualRate: number,
    months: number,
  ): number;
  calculateSweep(
    categories: Pick<Category, 'id' | 'name' | 'ratio' | 'off'>[],
    expenses: Pick<Expense, 'categoryId' | 'amount' | 'date'>[],
    allowance: number,
    fromISO: string,
    toISO: string,
  ): SweepSummary;
}

const DAYS_PER_YEAR = 365;
const MONTHS_PER_YEAR = 12;

export const tsFallbackCore: FinanceCoreApi = {
  backend: 'ts-fallback',
  roundTo500(value) {
    if (!Number.isFinite(value) || value <= 0) return 0;
    return Math.round(value / 500) * 500;
  },
  toYearly(amount, mode) {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    return mode === 'week' ? (amount * DAYS_PER_YEAR) / 7 : amount * MONTHS_PER_YEAR;
  },
  perDay: (yearly) => yearly / DAYS_PER_YEAR,
  perWeek: (yearly) => (yearly * 7) / DAYS_PER_YEAR,
  perMonth: (yearly) => yearly / MONTHS_PER_YEAR,
  allocationAmount(allowance, ratio) {
    if (!Number.isFinite(allowance) || !Number.isFinite(ratio) || allowance <= 0 || ratio <= 0) {
      return 0;
    }
    return this.roundTo500(allowance * ratio);
  },
  compoundSavingsProjection(principal, monthlyDeposit, annualRate, months) {
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    let balance = Math.max(0, principal);
    const deposit = Math.max(0, monthlyDeposit);
    for (let i = 0; i < months; i++) {
      balance = balance * (1 + monthlyRate) + deposit;
    }
    return Math.round(balance);
  },
  calculateSweep(categories, expenses, allowance, fromISO, toISO) {
    const spent = new Map<string, number>();
    for (const exp of expenses) {
      if (exp.date < fromISO || exp.date > toISO) continue;
      spent.set(exp.categoryId, (spent.get(exp.categoryId) ?? 0) + Math.max(0, exp.amount));
    }
    let totalSurplus = 0;
    let totalOverspent = 0;
    const known = new Set<string>();
    const breakdown = categories.map((cat) => {
      known.add(cat.id);
      const allocated = this.allocationAmount(allowance, cat.ratio);
      const actual = spent.get(cat.id) ?? 0;
      const diff = allocated - actual;
      if (diff > 0) totalSurplus += diff;
      else if (diff < 0) totalOverspent += Math.abs(diff);
      return { categoryId: cat.id, categoryName: cat.name, allocated, spent: actual, diff };
    });
    for (const [catId, amount] of spent.entries()) {
      if (!known.has(catId)) {
        totalOverspent += amount;
        breakdown.push({
          categoryId: catId,
          categoryName: 'Lainnya',
          allocated: 0,
          spent: amount,
          diff: -amount,
        });
      }
    }
    return {
      totalSurplus,
      totalOverspent,
      netSwept: Math.max(0, totalSurplus - totalOverspent),
      breakdown,
    };
  },
};

let activeCore: FinanceCoreApi = tsFallbackCore;
let loadPromise: Promise<FinanceCoreApi> | null = null;

export function getFinanceCore(): FinanceCoreApi {
  return activeCore;
}

export function loadFinanceCore(): Promise<FinanceCoreApi> {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      const mod = await import('../wasm/finance_core.js');
      if (typeof mod.default === 'function') {
        await mod.default();
      }
      activeCore = {
        backend: 'wasm',
        roundTo500: mod.round_to_500,
        toYearly: mod.to_yearly,
        perDay: mod.per_day,
        perWeek: mod.per_week,
        perMonth: mod.per_month,
        allocationAmount: mod.allocation_amount,
        compoundSavingsProjection: mod.compound_savings_projection,
        calculateSweep(categories, expenses, allowance, fromISO, toISO) {
          const json = mod.calculate_sweep_json(
            JSON.stringify(categories),
            JSON.stringify(expenses),
            allowance,
            fromISO,
            toISO,
          );
          return JSON.parse(json) as SweepSummary;
        },
      };
    } catch {
      activeCore = tsFallbackCore;
    }
    return activeCore;
  })();
  return loadPromise;
}
