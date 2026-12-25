export interface ReversePlanInput {
  target: number;
  saved: number;
  months: number;
}

export interface ReversePlanResult {
  gap: number;
  perMonth: number;
  perWeek: number;
  perDay: number;
  achieved: boolean;
}

export function reversePlan({ target, saved, months }: ReversePlanInput): ReversePlanResult | null {
  if (!Number.isFinite(target) || !Number.isFinite(saved) || !Number.isFinite(months)) return null;
  if (target <= 0 || months <= 0) return null;
  const gap = Math.max(0, target - saved);
  const perMonth = gap > 0 ? gap / months : 0;
  return {
    gap,
    perMonth,
    perWeek: (perMonth * 12) / 52,
    perDay: perMonth / 30,
    achieved: gap === 0,
  };
}
