import type { AppState } from '../types/finance';
import { formatIDR } from './money';
import { uid } from './id';

export type ActivityKind = 'pemasukan' | 'pengeluaran' | 'login' | 'logout';

export interface ActivityItem {
  id: string;
  ts: number;
  kind: ActivityKind;
  text: string;
}

export const MAX_ACTIVITY = 200;

export function activityEntry(kind: ActivityKind, text: string): ActivityItem {
  return { id: uid('act'), ts: Date.now(), kind, text };
}

export function appendActivity<T extends Pick<AppState, 'activity'>>(
  state: T,
  kind: ActivityKind,
  text: string,
): T {
  return {
    ...state,
    activity: [activityEntry(kind, text), ...state.activity].slice(0, MAX_ACTIVITY),
  };
}

export function diffActivity(
  prev: Pick<AppState, 'expenses' | 'incomes'>,
  next: Pick<AppState, 'expenses' | 'incomes' | 'categories'>,
): ActivityItem[] {
  const before = new Set([
    ...prev.expenses.map((item) => item.id),
    ...prev.incomes.map((item) => item.id),
  ]);
  const names = new Map(next.categories.map((category) => [category.id, category.name]));
  const added: ActivityItem[] = [];
  for (const expense of next.expenses) {
    if (before.has(expense.id)) continue;
    const category = names.get(expense.categoryId) ?? 'Tanpa kategori';
    const note = expense.note !== '' ? ` · ${expense.note}` : '';
    added.push(activityEntry('pengeluaran', `−${formatIDR(expense.amount)} · ${category}${note}`));
  }
  for (const income of next.incomes) {
    if (before.has(income.id)) continue;
    added.push(activityEntry('pemasukan', `+${formatIDR(income.amount)} · ${income.source}`));
  }
  return added.reverse();
}
