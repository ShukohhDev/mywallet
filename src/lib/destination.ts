import type { AppState, IncomeDestination } from '../types/finance';
import { END_SAVINGS_WALLET_ID, syncEndSavingsWallet } from './state';

const clamp = (value: number): number => Math.max(0, value);

export function destinationKey(dest?: IncomeDestination): string {
  if (!dest || dest.kind === 'jajan') return 'jajan';
  if (dest.kind === 'pot') return 'pot';
  return `wallet:${dest.walletId}`;
}

export function parseDestination(raw?: string | null): IncomeDestination {
  if (!raw || raw === 'jajan') return { kind: 'jajan' };
  if (raw === 'pot') return { kind: 'pot' };
  if (typeof raw === 'string' && raw.startsWith('wallet:')) {
    return { kind: 'wallet', walletId: raw.slice(7) };
  }
  return { kind: 'jajan' };
}

export function applyDestination<T extends Pick<AppState, 'endSavings' | 'wallets'>>(
  state: T,
  dest: IncomeDestination | undefined,
  amount: number,
): T {
  if (!dest || amount === 0) return state;
  if (dest.kind === 'jajan') return state;
  if (dest.kind === 'pot') {
    const nextEnd = clamp(state.endSavings + amount);
    return {
      ...state,
      endSavings: nextEnd,
      wallets: syncEndSavingsWallet(state.wallets, nextEnd),
    };
  }
  const exists = state.wallets.some((wallet) => wallet.id === dest.walletId);
  if (!exists) return state;
  const isEnd = dest.walletId === END_SAVINGS_WALLET_ID;
  const nextEnd = isEnd ? clamp(state.endSavings + amount) : state.endSavings;
  const nextWallets = state.wallets.map((wallet) =>
    wallet.id === dest.walletId ? { ...wallet, balance: clamp(wallet.balance + amount) } : wallet,
  );
  return {
    ...state,
    endSavings: nextEnd,
    wallets: isEnd ? syncEndSavingsWallet(nextWallets, nextEnd) : nextWallets,
  };
}
