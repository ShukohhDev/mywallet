import type { AppState } from '../types/finance';

export const EMERGENCY_MONTHS = 3;

export interface MonthlyObligationsSummary {
  bills: number;
  debts: number;
  total: number;
}

export function monthlyObligations(state: Pick<AppState, 'bills' | 'debts'>): MonthlyObligationsSummary {
  const bills = state.bills.reduce((sum, bill) => sum + Math.max(0, bill.amount), 0);
  const debts = state.debts
    .filter((debt) => debt.paid < debt.total)
    .reduce((sum, debt) => sum + Math.min(debt.installment, Math.max(0, debt.total - debt.paid)), 0);
  return { bills, debts, total: bills + debts };
}

export function emergencyTarget(state: Pick<AppState, 'bills' | 'debts'>): number {
  return monthlyObligations(state).total * EMERGENCY_MONTHS;
}
