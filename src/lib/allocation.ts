import type { AppState, Category, PeriodMode } from '../types/finance';
import { addDays, roundTo500, toISO } from './money';
import { CICILAN_CATEGORY, TAGIHAN_CATEGORY } from './state';
import { getFinanceCore } from './wasmCore';

export { roundTo500 };

export interface PeriodRange {
  start: Date;
  end: Date;
  startISO: string;
  endISO: string;
  totalDays: number;
}

export interface DailyAllowanceEntry {
  iso: string;
  amount: number;
}

export function roundAllocationCategories(categories: Category[], allowance: number): Category[] {
  if (allowance <= 0 || categories.length === 0) return categories;
  const activeIndices: number[] = [];
  let totalActiveRatio = 0;
  categories.forEach((cat, idx) => {
    if (cat.ratio > 0 && !cat.off) {
      activeIndices.push(idx);
      totalActiveRatio += cat.ratio;
    }
  });
  if (activeIndices.length === 0 || totalActiveRatio <= 0) return categories;

  const core = getFinanceCore();
  const allocs = activeIndices.map((idx) => {
    const cat = categories[idx];
    const raw = allowance * (cat.ratio / totalActiveRatio);
    let rounded = core.roundTo500(raw);
    if (raw > 0 && rounded === 0) rounded = 500;
    return { index: idx, raw, rounded, diff: raw - rounded };
  });

  const currentSum = allocs.reduce((sum, item) => sum + item.rounded, 0);
  let remainder = allowance - currentSum;
  let guard = 0;
  while (Math.abs(remainder) >= 250 && guard < 100) {
    guard++;
    if (remainder > 0) {
      allocs.sort((a, b) => b.diff - a.diff);
      const target = allocs[0];
      if (!target) break;
      target.rounded += 500;
      target.diff -= 500;
      remainder -= 500;
    } else {
      allocs.sort((a, b) => a.diff - b.diff);
      const target = allocs.find((item) => item.rounded > 500) ?? allocs[0];
      if (!target || target.rounded <= 500) break;
      target.rounded -= 500;
      target.diff += 500;
      remainder += 500;
    }
  }

  const allocMap = new Map<number, number>();
  for (const item of allocs) allocMap.set(item.index, item.rounded);

  return categories.map((cat, idx) => {
    const allocated = allocMap.get(idx);
    if (allocated === undefined) return cat;
    return { ...cat, ratio: allocated / allowance };
  });
}

export function allocationFor(allowance: number, categoryId: string, categories: Category[]): number {
  const category = categories.find((item) => item.id === categoryId);
  if (!category) return 0;
  if (allowance > 0) return getFinanceCore().allocationAmount(allowance, category.ratio);
  return allowance * category.ratio;
}

export function isPocketCategory(category: Pick<Category, 'id' | 'off'>): boolean {
  return !category.off && category.id !== CICILAN_CATEGORY && category.id !== TAGIHAN_CATEGORY;
}

export function categoryAllocatedAmount(
  state: Pick<AppState, 'allocationMode' | 'manualAllocations' | 'allowance' | 'categories'>,
  categoryId: string,
): number {
  const category = state.categories.find((item) => item.id === categoryId);
  if (!category || category.off) return 0;
  if (state.allocationMode === 'manual') {
    return Math.max(0, Math.round(state.manualAllocations?.[categoryId] ?? 0));
  }
  return allocationFor(state.allowance, categoryId, state.categories);
}

export function totalManualAllocated(
  state: Pick<AppState, 'categories' | 'manualAllocations'>,
): number {
  return state.categories.reduce((sum, category) => {
    if (!isPocketCategory(category)) return sum;
    return sum + Math.max(0, Math.round(state.manualAllocations?.[category.id] ?? 0));
  }, 0);
}

function startOfWeek(date: Date): Date {
  const day = date.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  return addDays(date, offset);
}

export function periodRange(mode: PeriodMode, ref: Date = new Date()): PeriodRange {
  const start = mode === 'week' ? startOfWeek(ref) : new Date(ref.getFullYear(), ref.getMonth(), 1);
  const end =
    mode === 'week' ? addDays(start, 6) : new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
  return {
    start,
    end,
    startISO: toISO(start),
    endISO: toISO(end),
    totalDays: Math.round((end.getTime() - start.getTime()) / 86400000) + 1,
  };
}

function daysInMonth(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

export function dailyAllowanceEntries(
  allowance: number,
  mode: PeriodMode,
  fromISO: string,
  toISODate: string,
): DailyAllowanceEntry[] {
  const entries: DailyAllowanceEntry[] = [];
  if (allowance <= 0 || fromISO > toISODate) return entries;
  let cursor = new Date(`${fromISO}T00:00:00`);
  const to = new Date(`${toISODate}T00:00:00`);
  let guard = 0;
  while (cursor <= to && guard < 800) {
    const amount = mode === 'week' ? allowance / 7 : allowance / daysInMonth(cursor);
    entries.push({ iso: toISO(cursor), amount });
    cursor = addDays(cursor, 1);
    guard++;
  }
  return entries;
}
