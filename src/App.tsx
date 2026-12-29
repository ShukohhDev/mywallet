import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type { AppState, ColorTheme, Language, PeriodMode, ThemeMode } from './types/finance';
import type { NotifyOptions } from './types/ui';
import { createStore, type AppStore, type CloudStatus } from './store';
import type { DerivedState } from './lib/derive';
import { buildInsights } from './lib/insights';
import { buildAlerts, notifyAlerts } from './lib/alerts';
import { buildTips } from './lib/tips';
import { notifyDue } from './lib/obligations';
import { applyProfile as applyProfileToCategories, findProfile } from './lib/profiles';
import { applyLifestyle } from './lib/lifestyles';
import { roundAllocationCategories } from './lib/allocation';
import { initialState } from './lib/state';
import { clearState, saveState } from './lib/storage';
import { currentUser, isAdmin, logout as endSession, touchSession } from './lib/auth';
import { appendActivity } from './lib/activity';
import { sweepTransition } from './lib/sweep';
import { refreshUsdRate } from './lib/rates';
import {
  getDeviceColorTheme,
  getDeviceTheme,
  loadPrefs,
  savePrefs,
  setDeviceColorTheme,
  setDeviceTheme,
} from './lib/prefs';
import {
  buildUserNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type NotificationItem,
} from './lib/notifications';
import { translate, getDeviceLanguage, setDeviceLanguage } from './lib/i18n';

import {
  ArrowUpIcon,
  BellIcon,
  BulbIcon,
  CalcIcon,
  CheckIcon,
  LogoutIcon,
  MoonIcon,
  SunIcon,
} from './components/react/icons';
import { AuthGate } from './components/react/AuthGate';
import { SectionNav, type NavItem } from './components/react/SectionNav';
import { BerandaView } from './components/react/BerandaView';
import { CatatSummaryBar } from './components/react/CatatSummaryBar';
import { KewajibanSummaryBar } from './components/react/KewajibanSummaryBar';
import { AnalisisSummaryBar } from './components/react/AnalisisSummaryBar';
import { TabunganSummaryBar } from './components/react/TabunganSummaryBar';
import { LaporanSummaryBar } from './components/react/LaporanSummaryBar';
import { DataSummaryBar } from './components/react/DataSummaryBar';
import { AdminSummaryBar } from './components/react/AdminSummaryBar';
import { DompetPanelReact } from './components/react/DompetPanelReact';
import { AlertsPanel } from './components/react/AlertsPanel';
import { WeekCard } from './components/react/WeekCard';
import { AllowanceCard } from './components/react/AllowanceCard';
import { WalletCards } from './components/react/WalletCards';
import { TotalAsetCard } from './components/react/TotalAsetCard';
import { InsightsPanel } from './components/react/InsightsPanel';
import { ChallengeCard } from './components/react/ChallengeCard';
import { TipsPanel } from './components/react/TipsPanel';
import { QuickEntry } from './components/react/QuickEntry';
import { PeriodPicker } from './components/react/PeriodPicker';
import { Calculator } from './components/react/Calculator';
import { NotificationCenter } from './components/react/NotificationCenter';
import { ExpensesPanel } from './components/react/ExpensesPanel';
import { IncomePanel } from './components/react/IncomePanel';
import { ShoppingListCard } from './components/react/ShoppingListCard';
import { ObligationsPanel } from './components/react/ObligationsPanel';
import { HealthCard } from './components/react/HealthCard';
import { CashflowChart } from './components/react/CashflowChart';
import { TrendPanel } from './components/react/TrendPanel';
import { AllocationDonut } from './components/react/AllocationDonut';
import { CalendarHeatmap } from './components/react/CalendarHeatmap';
import { MonthCompare } from './components/react/MonthCompare';
import { WhatIfPanel } from './components/react/WhatIfPanel';
import { EndSavingsCard } from './components/react/EndSavingsCard';
import { SavingsPanel } from './components/react/SavingsPanel';
import { WishlistPanel } from './components/react/WishlistPanel';
import { SeasonalPanel } from './components/react/SeasonalPanel';
import { ReportCard } from './components/react/ReportCard';
import { ReportIssueCard } from './components/react/ReportIssueCard';
import { DataControls } from './components/react/DataControls';
import { ActivityPanel } from './components/react/ActivityPanel';
import { AdminPanel } from './components/react/AdminPanel';
import { WhatsAppCard } from './components/react/WhatsAppCard';
import { SettingsPanel } from './components/react/SettingsPanel';
import { GuideTour } from './components/react/GuideTour';
import { TOUR_STEPS_BY_PAGE } from './lib/tourSteps';
import { loadLocalBg } from './lib/background';

interface ToastState {
  text: string;
  error?: boolean;
  undo?: () => void;
}

interface StoreSnapshot {
  state: AppState;
  derived: DerivedState;
  saved: boolean;
  cloudStatus: CloudStatus;
  lastSyncTime: string | null;
}

function QuickActions({
  prefix,
  quick,
  language,
  state,
  update,
  notify,
  onToggle,
  onClose,
}: {
  prefix: string;
  quick: 'expense' | 'income' | null;
  language: Language;
  state: AppState;
  update: (recipe: (prev: AppState) => AppState) => void;
  notify: (text: string, options?: NotifyOptions) => void;
  onToggle: (mode: 'expense' | 'income') => void;
  onClose: () => void;
}) {
  return (
    <>
      <div className={`quick-anchor ${prefix}`}>
        <button
          type="button"
          className={`btn btn-sm btn-quick-action btn-quick-expense${quick === 'expense' ? ' quick-on' : ''}`}
          data-mode="expense"
          aria-expanded={quick === 'expense'}
          title={`${translate('topbar.expense', language)} (Shortcut: E)`}
          onClick={(e) => {
            e.stopPropagation();
            onToggle('expense');
          }}
        >
          <span>{translate('topbar.expense', language)}</span>
          <kbd className="quick-kbd">E</kbd>
        </button>
        <div className="quick-pop-slot" data-mode="expense">
          {quick === 'expense' && (
            <QuickEntry
              mode="expense"
              state={state}
              update={update}
              notify={notify}
              onClose={onClose}
              lang={language}
            />
          )}
        </div>
      </div>
      <div className={`quick-anchor ${prefix}`}>
        <button
          type="button"
          className={`btn btn-sm btn-quick-action btn-quick-income${quick === 'income' ? ' quick-on' : ''}`}
          data-mode="income"
          aria-expanded={quick === 'income'}
          title={`${translate('topbar.income', language)} (Shortcut: P)`}
          onClick={(e) => {
            e.stopPropagation();
            onToggle('income');
          }}
        >
          <span>{translate('topbar.income', language)}</span>
          <kbd className="quick-kbd">P</kbd>
        </button>
        <div className="quick-pop-slot" data-mode="income">
          {quick === 'income' && (
            <QuickEntry
              mode="income"
              state={state}
              update={update}
              notify={notify}
              onClose={onClose}
              lang={language}
            />
          )}
        </div>
      </div>
    </>
  );
}

function AppShell({ user, onLogout }: { user: string; onLogout: () => void }) {
  const storeRef = useRef<AppStore | null>(null);
  if (!storeRef.current) {
    const s = createStore();
    const initialDerived = s.getDerived();
    const initialSt = s.getState();
    if (initialDerived.period && initialSt.periodKey !== initialDerived.period.startISO) {
      s.update((prev) => sweepTransition(prev, initialDerived.period!));
    }
    storeRef.current = s;
  }
  const store = storeRef.current;

  const [snapshot, setSnapshot] = useState<StoreSnapshot>(() => ({
    state: store.getState(),
    derived: store.getDerived(),
    saved: store.getSaved(),
    cloudStatus: store.getCloudStatus(),
    lastSyncTime: store.getLastSyncTime(),
  }));

  const [language, setLanguage] = useState<Language>(() => loadPrefs().language ?? getDeviceLanguage());
  const isEn = language === 'en';

  const [pickerOpen, setPickerOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [openPanel, setOpenPanel] = useState<string | null>(null);
  const [quick, setQuick] = useState<'expense' | 'income' | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [catatView, setCatatView] = useState<'all' | 'expenses' | 'income'>('all');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showBackTop, setShowBackTop] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [localBgUrl, setLocalBgUrl] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quickRef = useRef(quick);
  quickRef.current = quick;
  const logoutConfirmRef = useRef(logoutConfirmOpen);
  logoutConfirmRef.current = logoutConfirmOpen;
  const calcOpenRef = useRef(calcOpen);
  calcOpenRef.current = calcOpen;
  const openPanelRef = useRef(openPanel);
  openPanelRef.current = openPanel;

  const notify = useCallback((text: string, options?: NotifyOptions) => {
    setToast({ text, error: options?.error, undo: options?.undo });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(
      () => setToast(null),
      options?.undo ? 6000 : 2500,
    );
  }, []);

  const handleLogout = useCallback(() => {
    const s = store.getState();
    saveState(appendActivity(s, 'logout', `Keluar dari akun ${user}`));
    endSession();
    onLogout();
  }, [onLogout, store, user]);

  useEffect(() => {
    document.documentElement.dataset.theme = snapshot.state.theme;
    document.documentElement.dataset.colorTheme = snapshot.state.colorTheme ?? 'mywallet';
    setDeviceTheme(snapshot.state.theme);
    setDeviceColorTheme(snapshot.state.colorTheme ?? 'mywallet');
  }, [snapshot.state.colorTheme, snapshot.state.theme]);

  useEffect(() => {
    void refreshUsdRate();

    const syncSnapshot = () => {
      setSnapshot({
        state: store.getState(),
        derived: store.getDerived(),
        saved: store.getSaved(),
        cloudStatus: store.getCloudStatus(),
        lastSyncTime: store.getLastSyncTime(),
      });
    };

    const unsubscribe = store.subscribe((nextState, nextDerived) => {
      if (nextDerived.period && nextState.periodKey !== nextDerived.period.startISO) {
        store.update((s) => sweepTransition(s, nextDerived.period!));
        return;
      }
      notifyDue(nextState);
      notifyAlerts(nextState, nextDerived);
      buildUserNotifications(user, nextState, nextDerived, language)
        .then((items) => setNotifications(items))
        .catch(() => {});
      syncSnapshot();
    });

    buildUserNotifications(user, store.getState(), store.getDerived(), language)
      .then((items) => setNotifications(items))
      .catch(() => {});

    const onScroll = () => {
      const y = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
      setIsScrolled((prev) => (y >= 45 ? true : y <= 20 ? false : prev));
      setShowBackTop(y >= 360);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const onGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (logoutConfirmRef.current) setLogoutConfirmOpen(false);
        else if (calcOpenRef.current) setCalcOpen(false);
        else if (quickRef.current) setQuick(null);
        else if (openPanelRef.current) setOpenPanel(null);
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      const key = event.key.toLowerCase();
      if (key === 'e') {
        event.preventDefault();
        setQuick((prev) => (prev === 'expense' ? null : 'expense'));
      } else if (key === 'p') {
        event.preventDefault();
        setQuick((prev) => (prev === 'income' ? null : 'income'));
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);

    const onGlobalMouseDown = (event: MouseEvent) => {
      if (!quickRef.current) return;
      const target = event.target as HTMLElement | null;
      if (target?.classList?.contains('quick-backdrop')) {
        setQuick(null);
        return;
      }
      if (!target?.closest?.('.quick-anchor')) {
        setQuick(null);
      }
    };
    document.addEventListener('mousedown', onGlobalMouseDown);

    // Soft-glass spotlight glow following cursor across cards (desktop mouse only)
    const onCardPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const card = (event.target as HTMLElement | null)?.closest?.('.card, .bento-card') as HTMLElement | null;
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${Math.round(event.clientX - rect.left)}px`);
      card.style.setProperty('--my', `${Math.round(event.clientY - rect.top)}px`);
    };
    document.addEventListener('pointermove', onCardPointerMove, { passive: true });

    let lastTouch = Date.now();
    const onUserActivity = () => {
      const now = Date.now();
      if (now - lastTouch > 15_000) {
        lastTouch = now;
        touchSession();
      }
    };
    window.addEventListener('click', onUserActivity, { passive: true });
    window.addEventListener('keydown', onUserActivity, { passive: true });
    window.addEventListener('touchstart', onUserActivity, { passive: true });

    const checkSessionExpiry = () => {
      if (!currentUser()) handleLogout();
    };
    const sessionInterval = setInterval(checkSessionExpiry, 30_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkSessionExpiry();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', checkSessionExpiry);

    return () => {
      unsubscribe();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      clearInterval(sessionInterval);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onGlobalKeyDown);
      document.removeEventListener('mousedown', onGlobalMouseDown);
      document.removeEventListener('pointermove', onCardPointerMove);
      window.removeEventListener('click', onUserActivity);
      window.removeEventListener('keydown', onUserActivity);
      window.removeEventListener('touchstart', onUserActivity);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', checkSessionExpiry);
      store.destroy();
    };
  }, [handleLogout, language, store, user]);

  const { state, derived, saved, cloudStatus, lastSyncTime } = snapshot;

  // Hydrate local fallback background if saved in IndexedDB
  useEffect(() => {
    if (state.backgroundUrl) {
      setLocalBgUrl(null);
      return;
    }
    let alive = true;
    loadLocalBg(user)
      .then((url) => {
        if (alive && url) setLocalBgUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [state.backgroundUrl, user]);

  // Auto-open guided tour once for newly registered users after period is chosen
  useEffect(() => {
    if (import.meta.env?.MODE === 'test') return;
    if (state.mode !== null && !loadPrefs().tourSeen && state.expenses.length === 0 && state.incomes.length === 0) {
      setTourOpen(true);
      savePrefs({ tourSeen: true });
    }
  }, [state.mode, state.expenses.length, state.incomes.length]);

  const activeBgUrl = state.backgroundUrl || localBgUrl || '';
  const activeBgDim = state.backgroundDim ?? 45;
  const activeBgBlur = state.backgroundBlur ?? 4;

  const update = useCallback(
    (recipe: (prev: AppState) => AppState) => {
      store.update(recipe);
    },
    [store],
  );

  function handleSetLanguage(lang: Language) {
    setLanguage(lang);
    setDeviceLanguage(lang);
    savePrefs({ language: lang });
  }

  function pickMode(mode: PeriodMode) {
    update((s) => ({ ...s, mode }));
    setPickerOpen(false);
  }

  function applyProfile(profileId: string) {
    const profile = findProfile(profileId);
    update((s) => {
      const currentProfile = s.profile || 'tinggal-rumah';
      const savedProfileCategories = {
        ...(s.profileCategories || {}),
        [currentProfile]: s.categories,
      };
      const existing = savedProfileCategories[profileId];
      const nextCategories =
        existing && Array.isArray(existing) && existing.length > 0
          ? existing
          : (() => {
              const base = applyProfileToCategories(s.categories, profile);
              const styled = applyLifestyle(base, s.lifestyle);
              return s.allowance > 0 ? roundAllocationCategories(styled, s.allowance) : styled;
            })();
      return {
        ...s,
        profile: profileId,
        categories: nextCategories,
        profileCategories: { ...savedProfileCategories, [profileId]: nextCategories },
      };
    });
  }

  function toggleQuick(mode: 'expense' | 'income') {
    setQuick((prev) => (prev === mode ? null : mode));
  }

  function togglePanel(id: string) {
    setOpenPanel(id === 'nav-beranda' ? null : id);
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // jsdom does not implement scrollTo
    }
  }

  function resetAll() {
    clearState();
    store.replace(initialState());
  }

  const admin = isAdmin();
  const navItems: NavItem[] = [
    { id: 'nav-beranda', label: translate('nav.beranda', language) },
    { id: 'nav-catat', label: translate('nav.catat', language) },
    { id: 'nav-kewajiban', label: translate('nav.kewajiban', language) },
    { id: 'nav-analisis', label: translate('nav.analisis', language) },
    { id: 'nav-tabungan', label: translate('nav.tabungan', language) },
    { id: 'nav-laporan', label: translate('nav.laporan', language) },
    { id: 'nav-data', label: translate('nav.data', language) },
    { id: 'nav-pengaturan', label: translate('nav.pengaturan', language) },
    ...(admin ? [{ id: 'nav-admin', label: translate('nav.admin', language) }] : []),
  ];

  const activePageId = openPanel ?? 'nav-beranda';
  const activeTourSteps = TOUR_STEPS_BY_PAGE[activePageId] ?? [];

  const unreadCount = notifications.filter((n) => !n.read).length;
  const isBerandaOpen = !openPanel || openPanel === 'nav-beranda';

  const quickActionsNode = (prefix: string) => (
    <QuickActions
      prefix={prefix}
      quick={quick}
      language={language}
      state={state}
      update={update}
      notify={notify}
      onToggle={toggleQuick}
      onClose={() => setQuick(null)}
    />
  );

  return (
    <div className={`app${quick ? ' has-quick-open' : ''}${notifOpen ? ' has-notif-open' : ''}${activeBgUrl ? ' has-custom-bg' : ''}`}>
      {activeBgUrl && (
        <div className="app-bg-layer" aria-hidden="true">
          <div
            className="app-bg-image"
            style={{
              backgroundImage: `url("${activeBgUrl.replace(/"/g, '\\"')}")`,
              filter: activeBgBlur > 0 ? `blur(${activeBgBlur}px)` : undefined,
              transform: activeBgBlur > 0 ? 'scale(1.04)' : undefined,
            }}
          />
          <div
            className="app-bg-scrim"
            style={{ backgroundColor: `rgba(8, 12, 10, ${activeBgDim / 100})` }}
          />
        </div>
      )}
      <header className={`topbar${quick && !isScrolled ? ' has-active-quick' : ''}${notifOpen ? ' has-active-notif' : ''}`}>
        <div className="topbar-row-primary">
          <div className="topbar-brand-wrap">
            <h1 className="brand">
              <img src="/favicon.png?v=20261229" alt="Logo My Wallet" className="brand-logo-img" width={28} height={28} />
              <span>{translate('topbar.brand', language)}</span>
            </h1>
          </div>
          <div className="topbar-user-area">
            <div className="notif-anchor" id="notif-anchor">
              <button
                type="button"
                className={`topbar-bell-btn${unreadCount > 0 ? ' has-unread' : ''}${notifOpen ? ' bell-open' : ''}`}
                id="btn-bell"
                aria-label={isEn ? 'Notification Center' : 'Pusat Notifikasi'}
                aria-expanded={notifOpen}
                title={isEn ? 'Notifications' : 'Notifikasi'}
                onClick={() => setNotifOpen((v) => !v)}
              >
                <BellIcon />
                {unreadCount > 0 && (
                  <span
                    className="bell-badge"
                    aria-label={
                      isEn ? `${unreadCount} new notifications` : `${unreadCount} notifikasi baru`
                    }
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div id="slot-notif-center">
                  <NotificationCenter
                    items={notifications}
                    onClose={() => setNotifOpen(false)}
                    onMarkAllRead={() => {
                      markAllNotificationsAsRead(user, notifications.map((n) => n.id));
                      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                    }}
                    onMarkRead={(id) => {
                      markNotificationAsRead(user, id);
                      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
                    }}
                    lang={language}
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              className={`btn-lang-toggle${language === 'en' ? ' is-en' : ''}`}
              id="btn-lang-toggle"
              aria-label={language === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
              title={language === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
              onClick={() => handleSetLanguage(language === 'id' ? 'en' : 'id')}
            >
              <span className="lang-slider" aria-hidden="true" />
              <span className={`lang-choice${language === 'id' ? ' lang-active' : ''}`}>ID</span>
              <span className={`lang-choice${language === 'en' ? ' lang-active' : ''}`}>EN</span>
            </button>

            <button
              type="button"
              className="topbar-icon-btn fab-theme"
              id="btn-fab-theme"
              aria-label={isEn ? 'Toggle theme' : 'Ganti tema'}
              title={
                state.theme === 'dark'
                  ? translate('topbar.themeLight', language)
                  : translate('topbar.themeDark', language)
              }
              onClick={(e) => {
                const nextTheme: ThemeMode = state.theme === 'dark' ? 'light' : 'dark';
                const root = document.documentElement;
                root.style.setProperty('--vt-x', `${Math.round(e.clientX)}px`);
                root.style.setProperty('--vt-y', `${Math.round(e.clientY)}px`);
                const apply = () => {
                  root.dataset.theme = nextTheme;
                  setDeviceTheme(nextTheme);
                  update((s) => ({ ...s, theme: nextTheme }));
                };
                const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                const doc = document as Document & {
                  startViewTransition?: (cb: () => void) => void;
                };
                if (!reduced && typeof doc.startViewTransition === 'function') {
                  doc.startViewTransition(() => flushSync(apply));
                } else {
                  apply();
                }
              }}
            >
              {state.theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>

            <span
              className="chip chip-user"
              title={isEn ? `Logged in as ${user}` : `Masuk sebagai ${user}`}
            >
              {user}
            </span>
            {admin && (
              <span className="chip-admin-badge">{translate('topbar.adminBadge', language)}</span>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-logout"
              id="btn-logout"
              onClick={() => setLogoutConfirmOpen(true)}
            >
              {translate('topbar.logout', language)}
            </button>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="topbar-quick-wrapper" id="topbar-quick-wrapper">
            {!isScrolled && quickActionsNode('topbar-quick')}
          </div>
          <div id="slot-period-btn">
            {state.mode && (
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-period-select"
                id="btn-period-select"
                title={isEn ? 'Change Period' : 'Ganti Periode'}
                onClick={() => setPickerOpen(true)}
              >
                <span className="period-label-prefix">
                  {translate('topbar.periodPrefix', language)}
                </span>
                <span>
                  {state.mode === 'week'
                    ? translate('topbar.periodWeek', language)
                    : translate('topbar.periodMonth', language)}
                </span>
              </button>
            )}
          </div>
          <span
            className={`save-state${saved ? ' save-ok' : ''}`}
            id="topbar-save-state"
            title={translate('topbar.saved', language)}
          >
            {saved ? (
              <>
                <CheckIcon size={12} />{' '}
                <span className="save-state-text">{translate('topbar.saved', language)}</span>
              </>
            ) : (
              <span className="save-state-text">{translate('topbar.saving', language)}</span>
            )}
          </span>
          <span id="slot-cloud-sync">
            {cloudStatus !== 'disabled' && (
              <span className={`cloud-sync-chip cloud-sync-${cloudStatus}`}>
                {cloudStatus === 'synced'
                  ? translate('topbar.cloudSynced', language)
                  : cloudStatus === 'syncing'
                  ? translate('topbar.cloudSyncing', language)
                  : translate('topbar.cloudOffline', language)}
              </span>
            )}
          </span>
        </div>
      </header>

      <div id="slot-section-nav" className={quick && isScrolled ? 'has-active-quick' : undefined}>
        <SectionNav
          items={navItems}
          openId={openPanel ?? 'nav-beranda'}
          onOpen={(id) => {
            setTourOpen(false);
            togglePanel(id);
          }}
          isSticky={isScrolled}
          extraActions={isScrolled ? quickActionsNode('nav-quick') : undefined}
          lang={language}
        />
      </div>

      {activeTourSteps.length > 0 && (
        <div className="page-guide-bar">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-guide-hint"
            id="btn-page-guide"
            aria-expanded={tourOpen}
            onClick={() => setTourOpen((v) => !v)}
          >
            <BulbIcon size={15} />
            <span>{isEn ? 'Hint' : 'Petunjuk'}</span>
          </button>
        </div>
      )}

      <main
        className={isBerandaOpen ? 'front beranda-front' : 'beranda-front'}
        id="nav-beranda"
        style={isBerandaOpen ? undefined : { display: 'none' }}
      >
        <div id="slot-beranda-react">
          <BerandaView
            state={state}
            derived={derived}
            lang={language}
            onQuickExpense={() => toggleQuick('expense')}
            onQuickIncome={() => toggleQuick('income')}
            onChangePeriod={() => setPickerOpen(true)}
          />
        </div>
        <div id="slot-alerts">
          <AlertsPanel alerts={buildAlerts(state, derived, language)} lang={language} />
        </div>
        <div className="beranda-rows">
          <div className="beranda-pair">
            <div id="slot-week-card">
              <WeekCard state={state} derived={derived} notify={notify} lang={language} />
            </div>
            <div className="beranda-pair-stack">
              <div id="slot-total-aset">
                <TotalAsetCard state={state} lang={language} />
              </div>
              <div id="slot-challenge">
                <ChallengeCard state={state} derived={derived} lang={language} />
              </div>
            </div>
          </div>

          <div className="beranda-pair">
            <div id="slot-allowance-card">
              <AllowanceCard
                state={state}
                derived={derived}
                update={update}
                notify={notify}
                onChangePeriod={() => setPickerOpen(true)}
                lang={language}
              />
            </div>
            <aside className="beranda-col-side">
              <div id="slot-wallet-cards">
                <WalletCards state={state} derived={derived} update={update} lang={language} />
              </div>
            </aside>
          </div>

          <div className="split-grid-2">
            <div id="slot-insights">
              <InsightsPanel insights={buildInsights(state, derived, language)} lang={language} />
            </div>
            <div id="slot-tips">
              <TipsPanel tips={buildTips(state, derived, language)} lang={language} />
            </div>
          </div>
        </div>
      </main>

      <div id="nav-catat" className={openPanel === 'nav-catat' ? 'nav-section front' : 'nav-section'}>
        <div id="slot-catat-react">
          <CatatSummaryBar
            state={state}
            derived={derived}
            lang={language}
            onQuickExpense={() => toggleQuick('expense')}
            onQuickIncome={() => toggleQuick('income')}
          />
        </div>
        <div
          className="catat-mobile-switch"
          role="tablist"
          aria-label={isEn ? 'Record view options' : 'Pilihan tampilan pencatatan'}
        >
          {(['all', 'expenses', 'income'] as const).map((view) => (
            <button
              key={view}
              type="button"
              role="tab"
              aria-selected={catatView === view}
              className={`catat-switch-btn${catatView === view ? ' active' : ''}`}
              id={`catat-tab-${view}`}
              onClick={() => setCatatView(view)}
            >
              {view === 'all'
                ? translate('catat.switchAll', language)
                : view === 'expenses'
                ? translate('catat.switchExpenses', language)
                : translate('catat.switchIncome', language)}
            </button>
          ))}
        </div>
        <div className={`catat-split-grid show-${catatView}`} id="catat-split-grid">
          <div className="catat-column catat-col-expenses" id="slot-expenses">
            <ExpensesPanel state={state} update={update} notify={notify} lang={language} />
          </div>
          <div className="catat-column catat-col-income" id="slot-income">
            <IncomePanel state={state} update={update} notify={notify} lang={language} />
          </div>
        </div>
        <div className="split-grid-2 catat-bottom-grid">
          <div id="slot-whatsapp">
            <WhatsAppCard state={state} update={update} notify={notify} lang={language} />
          </div>
          <div id="slot-shopping-list">
            <ShoppingListCard state={state} update={update} notify={notify} lang={language} />
          </div>
        </div>
      </div>

      <div
        id="nav-kewajiban"
        className={openPanel === 'nav-kewajiban' ? 'nav-section front' : 'nav-section'}
      >
        <div id="slot-kewajiban-react">
          <KewajibanSummaryBar state={state} lang={language} />
        </div>
        <div id="slot-obligations">
          <ObligationsPanel state={state} update={update} notify={notify} lang={language} />
        </div>
      </div>

      <div
        id="nav-analisis"
        className={openPanel === 'nav-analisis' ? 'nav-section front' : 'nav-section'}
      >
        <div id="slot-analisis-react">
          <AnalisisSummaryBar state={state} derived={derived} lang={language} />
        </div>
        <div id="slot-health">
          <HealthCard state={state} derived={derived} lang={language} />
        </div>
        <div id="slot-cashflow">
          <CashflowChart state={state} derived={derived} lang={language} />
        </div>
        <div id="slot-trend">
          <TrendPanel state={state} lang={language} />
        </div>
        <div id="slot-donut">
          <AllocationDonut state={state} derived={derived} lang={language} />
        </div>
        <div id="slot-heatmap">
          <CalendarHeatmap state={state} update={update} lang={language} />
        </div>
        <div className="split-grid-2">
          <div id="slot-monthcompare">
            <MonthCompare state={state} derived={derived} lang={language} />
          </div>
          <div id="slot-whatif">
            <WhatIfPanel state={state} derived={derived} lang={language} />
          </div>
        </div>
      </div>

      <div
        id="nav-tabungan"
        className={openPanel === 'nav-tabungan' ? 'nav-section front' : 'nav-section'}
      >
        <div id="slot-tabungan-react">
          <TabunganSummaryBar state={state} lang={language} />
        </div>
        <div className="tabungan-split-grid">
          <div className="tabungan-col tabungan-col-left" id="slot-endsavings">
            <EndSavingsCard state={state} update={update} notify={notify} lang={language} />
          </div>
          <div className="tabungan-col tabungan-col-right" id="slot-dompet">
            <DompetPanelReact state={state} update={update} lang={language} />
          </div>
        </div>
        <div className="tabungan-split-grid">
          <div className="tabungan-col tabungan-col-left" id="slot-savings">
            <SavingsPanel state={state} derived={derived} update={update} lang={language} />
          </div>
          <div className="tabungan-col tabungan-col-right" id="slot-wishlist">
            <WishlistPanel state={state} derived={derived} update={update} lang={language} />
          </div>
        </div>
        <div id="slot-seasonal">
          <SeasonalPanel state={state} derived={derived} update={update} notify={notify} lang={language} />
        </div>
      </div>

      <div
        id="nav-laporan"
        className={openPanel === 'nav-laporan' ? 'nav-section front' : 'nav-section'}
      >
        <div id="slot-laporan-react">
          <LaporanSummaryBar
            user={user}
            state={state}
            derived={derived}
            notify={notify}
            lang={language}
          />
        </div>
        <div id="slot-report">
          <ReportCard state={state} notify={notify} lang={language} />
        </div>
      </div>

      <div id="nav-data" className={openPanel === 'nav-data' ? 'nav-section front' : 'nav-section'}>
        <div id="slot-data-react">
          <DataSummaryBar user={user} state={state} cloudStatus={cloudStatus} lang={language} />
        </div>
        <div id="slot-data-controls">
          <DataControls
            state={state}
            saved={saved}
            cloudStatus={cloudStatus}
            lastSyncTime={lastSyncTime}
            onSyncNow={store.syncNow}
            onPullNow={store.pullNow}
            onImport={store.replace}
            onReset={resetAll}
            notify={notify}
            lang={language}
          />
        </div>
        <div className="split-grid-2">
          <div id="slot-report-issue">
            <ReportIssueCard notify={notify} lang={language} />
          </div>
          <div id="slot-activity">
            <ActivityPanel state={state} lang={language} />
          </div>
        </div>
      </div>

      <div
        id="nav-pengaturan"
        className={openPanel === 'nav-pengaturan' ? 'nav-section front' : 'nav-section'}
      >
        <SettingsPanel
          user={user}
          state={state}
          cloudStatus={cloudStatus}
          update={update}
          notify={notify}
          onColorThemeChange={(c: ColorTheme) => {
            document.documentElement.dataset.colorTheme = c;
            setDeviceColorTheme(c);
            update((s) => ({ ...s, colorTheme: c }));
          }}
          onThemeModeChange={(m: ThemeMode) => {
            document.documentElement.dataset.theme = m;
            setDeviceTheme(m);
            update((s) => ({ ...s, theme: m }));
          }}
          lang={language}
        />
      </div>

      {admin && (
        <div
          id="nav-admin"
          className={openPanel === 'nav-admin' ? 'nav-section front' : 'nav-section'}
        >
          <div id="slot-admin-react">
            <AdminSummaryBar currentUser={user} lang={language} />
          </div>
          <div id="slot-admin">
            {openPanel === 'nav-admin' && (
              <AdminPanel currentUser={user} notify={notify} lang={language} />
            )}
          </div>
        </div>
      )}

      <footer className="footer muted small">{translate('footer.text', language)}</footer>

      <div id="slot-toast">
        {toast && (
          <div className={`toast${toast.error ? ' toast-error' : ''}`} role="status">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {toast.error ? <strong>!</strong> : <CheckIcon size={12} />}
              <span>{toast.text}</span>
            </span>
            {toast.undo && (
              <button
                type="button"
                className="btn btn-ghost btn-sm toast-undo"
                id="btn-toast-undo"
                onClick={() => {
                  const undoFn = toast.undo;
                  setToast(null);
                  undoFn?.();
                }}
              >
                {isEn ? 'Undo' : 'Urungkan'}
              </button>
            )}
          </div>
        )}
      </div>

      <div id="slot-period-picker">
        {(pickerOpen || (state.mode === null && cloudStatus !== 'syncing')) && (
          <PeriodPicker
            current={state.mode}
            onPick={pickMode}
            onCancel={state.mode === null ? undefined : () => setPickerOpen(false)}
            profile={state.profile}
            onApplyProfile={applyProfile}
            lang={language}
          />
        )}
      </div>

      <div id="slot-calculator">
        {calcOpen && (
          <div className="calc-pop" id="calc-pop-inner">
            <Calculator
              onUseNumber={(value) => {
                update((s) => ({ ...s, allowance: value }));
                setCalcOpen(false);
              }}
              onClose={() => setCalcOpen(false)}
              lang={language}
            />
          </div>
        )}
      </div>

      <div id="slot-logout-confirm">
        {logoutConfirmOpen && (
          <div
            className="overlay"
            id="modal-logout-confirm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLogoutConfirmOpen(false);
            }}
          >
            <div className="overlay-card" style={{ maxWidth: 400, padding: '28px 24px', textAlign: 'center' }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  margin: '0 auto 16px',
                  borderRadius: '50%',
                  background: 'var(--danger-soft, rgba(239, 68, 68, 0.14))',
                  color: 'var(--danger, #ef4444)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <LogoutIcon />
              </div>
              <h2 className="overlay-title" id="logout-confirm-title" style={{ fontSize: '1.25rem', marginBottom: 8 }}>
                {translate('topbar.logoutConfirmTitle', language)}
              </h2>
              <p className="overlay-sub" style={{ marginBottom: 24, fontSize: '0.95rem', lineHeight: 1.5 }}>
                {isEn ? (
                  <>
                    Are you sure you want to sign out of <strong>{user}</strong>?
                  </>
                ) : (
                  <>
                    Apakah Anda yakin ingin keluar dari akun <strong>{user}</strong>?
                  </>
                )}
              </p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  id="btn-cancel-logout"
                  style={{ flex: 1 }}
                  onClick={() => setLogoutConfirmOpen(false)}
                >
                  {translate('topbar.logoutCancelBtn', language)}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  id="btn-confirm-logout"
                  style={{ flex: 1 }}
                  onClick={() => {
                    setLogoutConfirmOpen(false);
                    handleLogout();
                  }}
                >
                  {translate('topbar.logoutConfirmBtn', language)}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <GuideTour
        steps={activeTourSteps}
        open={tourOpen}
        onClose={() => {
          setTourOpen(false);
          savePrefs({ tourSeen: true });
        }}
        lang={language}
      />

      {showBackTop && (
        <button
          type="button"
          className="fab-back-top"
          aria-label={isEn ? 'Back to top' : 'Kembali ke atas'}
          title={isEn ? 'Back to top' : 'Kembali ke atas'}
          onClick={() => {
            try {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } catch {
              // jsdom
            }
          }}
        >
          <ArrowUpIcon size={18} />
        </button>
      )}

      <button
        type="button"
        className={`fab${calcOpen ? ' fab-open' : ''}`}
        id="fab-calc"
        aria-label={isEn ? 'Calculator' : 'Kalkulator'}
        aria-expanded={calcOpen}
        title={isEn ? 'Quick calculator' : 'Kalkulator cepat'}
        onClick={() => setCalcOpen((v) => !v)}
      >
        <CalcIcon />
      </button>
    </div>
  );
}

export function App() {
  const [activeUser, setActiveUser] = useState<string | null>(() => {
    document.documentElement.dataset.colorTheme = getDeviceColorTheme();
    document.documentElement.dataset.theme = getDeviceTheme();
    return currentUser();
  });

  useEffect(() => {
    const syncSession = () => {
      const active = currentUser();
      setActiveUser((prev) => (prev === active ? prev : active));
    };
    window.addEventListener('focus', syncSession);
    document.addEventListener('visibilitychange', syncSession);
    return () => {
      window.removeEventListener('focus', syncSession);
      document.removeEventListener('visibilitychange', syncSession);
    };
  }, []);

  if (!activeUser) {
    return <AuthGate onAuthed={(user) => setActiveUser(user)} />;
  }

  return <AppShell user={activeUser} onLogout={() => setActiveUser(null)} />;
}

/**
 * Compatibility helper for DOM-based integration tests (e.g., jsdom tests).
 */
export function mountApp(rootContainer: HTMLElement | null): () => void {
  if (!rootContainer) return () => {};
  const root: Root = createRoot(rootContainer);
  flushSync(() => {
    root.render(<App />);
  });
  return () => {
    root.unmount();
    rootContainer.innerHTML = '';
  };
}

export default App;
