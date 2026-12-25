import type { AppState } from './types/finance';
import { loadState, saveState } from './lib/storage';
import { diffActivity, MAX_ACTIVITY } from './lib/activity';
import { currentUser } from './lib/auth';
import { pushStateToCloud, pullStateFromCloud } from './lib/cloudSync';
import { getSupabaseClient } from './lib/supabase';
import { syncEndSavingsWallet } from './lib/state';
import { derive, type DerivedState } from './lib/derive';

export type CloudStatus = 'disabled' | 'idle' | 'syncing' | 'synced' | 'error';
export type StoreListener = (state: AppState, derived: DerivedState) => void;

export interface AppStore {
  getState: () => AppState;
  getDerived: () => DerivedState;
  getSaved: () => boolean;
  getCloudStatus: () => CloudStatus;
  getLastSyncTime: () => string | null;
  update: (recipe: (prev: AppState) => AppState) => void;
  replace: (newState: AppState) => void;
  syncNow: () => Promise<boolean>;
  pullNow: () => Promise<boolean>;
  subscribe: (fn: StoreListener) => () => void;
  reloadFromStorage: () => void;
  destroy: () => void;
}

export function createStore(): AppStore {
  let state: AppState = loadState();
  let derived: DerivedState = derive(state);
  let saved = true;
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  let cloudDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  let lastSyncTime: string | null = null;

  const user = currentUser();
  let cloudStatus: CloudStatus = !user || !getSupabaseClient() ? 'disabled' : 'idle';

  const listeners = new Set<StoreListener>();

  function notify(): void {
    derived = derive(state);
    listeners.forEach((listener) => {
      try {
        listener(state, derived);
      } catch (err) {
        console.error('Store listener error:', err);
      }
    });
  }

  function scheduleSave(): void {
    saveState(state);
    saved = true;
    notify();

    const activeUser = currentUser();
    if (activeUser && getSupabaseClient()) {
      if (cloudDebounceTimer) clearTimeout(cloudDebounceTimer);
      cloudDebounceTimer = setTimeout(() => {
        cloudStatus = 'syncing';
        notify();
        pushStateToCloud(activeUser, state)
          .then((res) => {
            if (res.success) {
              cloudStatus = 'synced';
              if (res.updatedAt) lastSyncTime = res.updatedAt;
            } else {
              cloudStatus = 'error';
            }
            notify();
          })
          .catch(() => {
            cloudStatus = 'error';
            notify();
          });
      }, 1200);
    }
  }

  function update(recipe: (prev: AppState) => AppState): void {
    const prev = state;
    const next = recipe(prev);
    const activeProfile = next.profile || 'tinggal-rumah';
    const profileCategories = {
      ...(next.profileCategories || prev.profileCategories || {}),
      [activeProfile]: next.categories,
    };
    const withProfileCats: AppState = { ...next, profileCategories };
    const syncedWallets = syncEndSavingsWallet(
      withProfileCats.wallets,
      withProfileCats.endSavings,
      withProfileCats.endSavingsTargetWalletId,
    );
    const withWallets =
      syncedWallets !== withProfileCats.wallets ? { ...withProfileCats, wallets: syncedWallets } : withProfileCats;
    const added = diffActivity(prev, withWallets);
    state =
      added.length === 0
        ? withWallets
        : { ...withWallets, activity: [...added, ...withWallets.activity].slice(0, MAX_ACTIVITY) };
    scheduleSave();
  }

  function replace(newState: AppState): void {
    const activeProfile = newState.profile || 'tinggal-rumah';
    const profileCategories = {
      ...(newState.profileCategories || {}),
      [activeProfile]: newState.categories,
    };
    const withCats: AppState = { ...newState, profileCategories };
    const syncedWallets = syncEndSavingsWallet(
      withCats.wallets,
      withCats.endSavings,
      withCats.endSavingsTargetWalletId,
    );
    state = syncedWallets !== withCats.wallets ? { ...withCats, wallets: syncedWallets } : withCats;
    scheduleSave();
  }

  async function syncNow(): Promise<boolean> {
    const activeUser = currentUser();
    if (!activeUser || !getSupabaseClient()) return false;
    cloudStatus = 'syncing';
    notify();
    const res = await pushStateToCloud(activeUser, state);
    if (res.success) {
      cloudStatus = 'synced';
      if (res.updatedAt) lastSyncTime = res.updatedAt;
      notify();
      return true;
    }
    cloudStatus = 'error';
    notify();
    return false;
  }

  async function pullNow(): Promise<boolean> {
    const activeUser = currentUser();
    if (!activeUser || !getSupabaseClient()) return false;
    cloudStatus = 'syncing';
    notify();
    const res = await pullStateFromCloud(activeUser);
    if (res.success && res.state) {
      saveState(res.state);
      state = res.state;
      cloudStatus = 'synced';
      if (res.updatedAt) lastSyncTime = res.updatedAt;
      notify();
      return true;
    }
    cloudStatus = 'error';
    notify();
    return false;
  }

  function initCloudSync(): void {
    const activeUser = currentUser();
    if (!activeUser || !getSupabaseClient()) return;
    cloudStatus = 'syncing';
    notify();

    pullStateFromCloud(activeUser)
      .then((res) => {
        if (res.success && res.state) {
          const local = loadState();
          const isLocalEmpty =
            local.mode === null ||
            (local.expenses.length === 0 && local.incomes.length === 0 && local.allowance === 0);
          const cloudHasData =
            res.state.mode !== null ||
            res.state.expenses.length > 0 ||
            res.state.incomes.length > 0 ||
            res.state.allowance > 0;
          const cloudHasMore =
            res.state.expenses.length > local.expenses.length ||
            res.state.incomes.length > local.incomes.length ||
            (res.state.activity?.length ?? 0) > (local.activity?.length ?? 0);

          if ((isLocalEmpty && cloudHasData) || cloudHasMore) {
            saveState(res.state);
            state = res.state;
          }
          cloudStatus = 'synced';
          if (res.updatedAt) lastSyncTime = res.updatedAt;
          notify();
        } else {
          pushStateToCloud(activeUser, loadState()).then((pushRes) => {
            if (pushRes.success) {
              cloudStatus = 'synced';
              if (pushRes.updatedAt) lastSyncTime = pushRes.updatedAt;
            } else {
              cloudStatus = 'idle';
            }
            notify();
          });
        }
      })
      .catch(() => {
        cloudStatus = 'idle';
        notify();
      });
  }

  initCloudSync();

  return {
    getState: () => state,
    getDerived: () => derived,
    getSaved: () => saved,
    getCloudStatus: () => cloudStatus,
    getLastSyncTime: () => lastSyncTime,
    update,
    replace,
    syncNow,
    pullNow,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    reloadFromStorage() {
      state = loadState();
      derived = derive(state);
      notify();
    },
    destroy() {
      if (saveTimer) clearTimeout(saveTimer);
      if (cloudDebounceTimer) clearTimeout(cloudDebounceTimer);
      listeners.clear();
    },
  };
}
