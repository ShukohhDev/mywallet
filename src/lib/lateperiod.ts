import type { AppState, Category } from '../types/finance';
import { formatIDR } from './money';
import { findProfile } from './profiles';
import { categoryKind } from './state';
import type { DerivedState } from './derive';

export interface LatePlanChange {
  id: string;
  name: string;
  before: number;
  after: number;
}

export interface LatePlanResult {
  remaining: number;
  daysLeft: number;
  need: number;
  shortfall: number;
  changes: LatePlanChange[];
  ratios: Record<string, number>;
  text: string;
}

export function latePlan(state: AppState, derived: DerivedState): LatePlanResult | null {
  const period = derived.period;
  if (!state.mode || !period || state.allowance <= 0 || derived.elapsedDays < 1) return null;
  const pace = derived.spentInPeriod / derived.elapsedDays;
  if (!(pace > 0) || pace * period.totalDays <= state.allowance) return null;

  const daysLeft = Math.max(1, period.totalDays - derived.elapsedDays);
  const rawHarianRatio = state.categories
    .filter((category: Category) => categoryKind(category) === 'harian')
    .reduce((sum, category) => sum + category.ratio, 0);
  const profileHarianRatio = findProfile(state.profile).ratios
    .filter((r) => categoryKind({ id: r.id }) === 'harian')
    .reduce((sum, r) => sum + r.ratio, 0);
  const effectiveHarianRatio =
    profileHarianRatio > 0 ? Math.min(rawHarianRatio, profileHarianRatio) : rawHarianRatio;
  const needPerDay = (effectiveHarianRatio * state.allowance) / period.totalDays;
  const need = needPerDay * daysLeft;
  const remaining = derived.remainingInPeriod;
  const cut = remaining < need ? ['keinginan', 'tabungan'] : ['keinginan'];
  const ratios: Record<string, number> = {};
  let survivorSum = 0;

  for (const category of state.categories) {
    if (cut.includes(categoryKind(category))) {
      ratios[category.id] = 0;
      continue;
    }
    ratios[category.id] = category.ratio;
    survivorSum += category.ratio;
  }
  if (survivorSum <= 0) return null;
  for (const id of Object.keys(ratios)) ratios[id] = ratios[id] / survivorSum;

  const changes = state.categories
    .filter((category) => Math.abs((ratios[category.id] ?? 0) - category.ratio) > 1e-6)
    .map((category) => ({
      id: category.id,
      name: category.name,
      before: category.ratio,
      after: ratios[category.id],
    }));

  if (changes.length === 0) return null;
  return {
    remaining,
    daysLeft,
    need,
    shortfall: Math.max(0, need - remaining),
    changes,
    ratios,
    text: `Tercatat boros dari rencana: sisa ${formatIDR(remaining)} untuk ${daysLeft} hari ke depan, padahal kebutuhan harian ~${formatIDR(needPerDay)}/hari.`,
  };
}
