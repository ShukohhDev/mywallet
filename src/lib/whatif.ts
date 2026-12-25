import type { AppState } from '../types/finance';

export interface WhatIfInput {
  allowancePct: number;
  pacePct: number;
}

export interface WhatIfResult {
  allowance: number;
  pace: number;
  projectedExpense: number;
  projectedEnd: number;
  perDay: number;
  currentEnd: number;
}

export function whatIf(
  state: Pick<AppState, 'allowance'>,
  derived: { period: { totalDays: number } | null; elapsedDays: number; spentInPeriod: number },
  input: WhatIfInput,
): WhatIfResult | null {
  const period = derived.period;
  if (!period || state.allowance <= 0) return null;
  const allowance = Math.max(0, state.allowance * (1 + input.allowancePct / 100));
  const basePace =
    derived.elapsedDays >= 1 && derived.spentInPeriod > 0
      ? derived.spentInPeriod / derived.elapsedDays
      : state.allowance / period.totalDays;
  const pace = Math.max(0, basePace * (1 + input.pacePct / 100));
  return {
    allowance,
    pace,
    projectedExpense: pace * period.totalDays,
    projectedEnd: allowance - pace * period.totalDays,
    perDay: allowance / period.totalDays,
    currentEnd: state.allowance - basePace * period.totalDays,
  };
}
