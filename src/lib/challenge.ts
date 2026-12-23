import type { AppState } from '../types/finance';
import { periodRange, type PeriodRange } from './allocation';
import { addDays } from './money';

export const CHALLENGE_RATIO = 0.8;
export const CHALLENGE_LOOKBACK = 12;

export interface ChallengeResult {
  target: number;
  spent: number;
  left: number;
  progressPct: number;
  passed: boolean;
  finished: boolean;
  points: number;
  streak: number;
}

function spentBetween(state: Pick<AppState, 'expenses'>, startISO: string, endISO: string): number {
  let sum = 0;
  for (const expense of state.expenses) {
    if (expense.date >= startISO && expense.date <= endISO) sum += expense.amount;
  }
  return sum;
}

export function challenge(
  state: Pick<AppState, 'mode' | 'allowance' | 'expenses'>,
  derived: { period: PeriodRange | null; spentInPeriod: number; elapsedDays: number },
): ChallengeResult | null {
  if (!derived.period || !state.mode || state.allowance <= 0) return null;
  const mode = state.mode;
  const period = derived.period;
  const target = state.allowance * CHALLENGE_RATIO;
  const spent = derived.spentInPeriod;
  let points = 0;
  let streak = 0;
  let broken = false;
  let ref = period.start;
  for (let i = 0; i < CHALLENGE_LOOKBACK; i++) {
    ref = addDays(ref, -1);
    const past = periodRange(mode, ref);
    const pastSpent = spentBetween(state, past.startISO, past.endISO);
    if (pastSpent > 0) {
      if (pastSpent <= target) {
        points += 1;
        if (!broken) streak += 1;
      } else {
        broken = true;
      }
    }
    ref = past.start;
  }
  return {
    target,
    spent,
    left: target - spent,
    progressPct: target > 0 ? Math.min(100, Math.round((spent / target) * 100)) : 0,
    passed: spent <= target,
    finished: derived.elapsedDays >= period.totalDays,
    points,
    streak,
  };
}
