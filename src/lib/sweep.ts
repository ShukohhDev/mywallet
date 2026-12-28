import type { AppState, SweepSummary } from '../types/finance';
import { isPocketCategory, periodRange, type PeriodRange } from './allocation';
import { addDays } from './money';
import { END_SAVINGS_WALLET_ID, syncEndSavingsWallet } from './state';
import { getFinanceCore } from './wasmCore';

function previousPeriod(mode: 'week' | 'month', current: PeriodRange): PeriodRange {
  if (mode === 'week') return periodRange('week', addDays(current.start, -1));
  return periodRange('month', new Date(current.start.getFullYear(), current.start.getMonth(), 0));
}

export function calculateSweep(state: AppState, fromISO: string, toISO: string): SweepSummary {
  if (state.allocationMode === 'manual') {
    const manualMap = state.manualAllocations ?? {};
    const totalManual = state.categories.reduce((sum, cat) => {
      if (!isPocketCategory(cat)) return sum;
      return sum + Math.max(0, Math.round(manualMap[cat.id] ?? 0));
    }, 0);
    if (totalManual <= 0) {
      return { totalSurplus: 0, totalOverspent: 0, netSwept: 0, breakdown: [] };
    }
    const effectiveCategories = state.categories.map((cat) => {
      if (!isPocketCategory(cat)) return { ...cat, ratio: 0 };
      const amt = Math.max(0, Math.round(manualMap[cat.id] ?? 0));
      return { ...cat, ratio: amt / totalManual };
    });
    return getFinanceCore().calculateSweep(effectiveCategories, state.expenses, totalManual, fromISO, toISO);
  }
  // Delegasi langsung ke Rust WASM finance-core (dengan fallback TS otomatis)
  return getFinanceCore().calculateSweep(state.categories, state.expenses, state.allowance, fromISO, toISO);
}

export function sweepTransition(state: AppState, period: PeriodRange): AppState {
  if (!state.mode) return state;
  const key = period.startISO;
  if (state.periodKey === key) return state;
  if (state.periodKey === '') return { ...state, periodKey: key };

  const prev = previousPeriod(state.mode, period);
  const { netSwept } = calculateSweep(state, prev.startISO, prev.endISO);
  const roundedSwept = Math.round(netSwept);
  const periodSaved = Math.max(0, roundedSwept + (state.endSavings || 0));

  let nextHistory = Array.isArray(state.endSavingsHistory) ? [...state.endSavingsHistory] : [];
  if (periodSaved > 0) {
    const startObj = prev.start;
    const endObj = prev.end;
    const periodLabel =
      state.mode === 'week'
        ? `Minggu ${startObj.getDate()} ${startObj.toLocaleDateString('id-ID', { month: 'short' })} - ${endObj.getDate()} ${endObj.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}`
        : `Bulan ${startObj.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`;

    const entryId = `esh-${prev.startISO}-${prev.endISO}`;
    nextHistory = nextHistory.filter((h) => h.id !== entryId);
    nextHistory.unshift({
      id: entryId,
      periodLabel,
      mode: state.mode,
      startDate: prev.startISO,
      endDate: prev.endISO,
      amount: periodSaved,
      date: prev.endISO,
    });
  }

  const nextWallets = syncEndSavingsWallet(state.wallets, 0, END_SAVINGS_WALLET_ID);
  const isManual = state.allocationMode === 'manual';
  return {
    ...state,
    periodKey: key,
    endSavings: 0,
    endSavingsHistory: nextHistory,
    wallets: nextWallets,
    ...(isManual ? { allowance: 0, manualAllocations: {} } : {}),
  };
}
