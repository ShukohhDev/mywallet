import type { ColorTheme, Language, ThemeMode } from '../types/finance';
import { currentUser } from './auth';
export { getDeviceLanguage, setDeviceLanguage } from './i18n';

const KEY_BASE = 'kalkulator-duitmu:prefs';
export const DEVICE_COLOR_THEME_KEY = 'kalkulator-duitmu:device-color-theme';
export const DEVICE_THEME_KEY = 'kalkulator-duitmu:device-theme';

const VIEWS = ['day', 'week', 'month', 'year'] as const;
const CHART_TYPES = ['bar', 'line', 'donut', 'category'] as const;
const CURRENCIES = ['idr', 'usd'] as const;
const COLOR_THEMES: ColorTheme[] = ['mywallet', 'amber', 'sapphire', 'emerald', 'sage', 'nordic'];
const THEMES: ThemeMode[] = ['light', 'dark'];

export interface UserPrefs {
  view: (typeof VIEWS)[number];
  chartType: (typeof CHART_TYPES)[number];
  trendView: (typeof VIEWS)[number];
  walletCurrency: (typeof CURRENCIES)[number];
  usdRate: number;
  usdRateAt: string;
  asetVisible: boolean;
  profilePicked: boolean;
  colorTheme?: ColorTheme;
  theme?: ThemeMode;
  language?: Language;
  tourSeen?: boolean;
}

export function getDeviceColorTheme(): ColorTheme {
  try {
    const saved = localStorage.getItem(DEVICE_COLOR_THEME_KEY);
    if (saved && (COLOR_THEMES as string[]).includes(saved)) return saved as ColorTheme;
  } catch {
    // ignore storage errors
  }
  return 'mywallet';
}

export function setDeviceColorTheme(colorTheme: ColorTheme): void {
  try {
    localStorage.setItem(DEVICE_COLOR_THEME_KEY, colorTheme);
  } catch {
    // ignore
  }
}

export function getDeviceTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(DEVICE_THEME_KEY);
    if (saved && (THEMES as string[]).includes(saved)) return saved as ThemeMode;
  } catch {
    // ignore
  }
  return 'light';
}

export function setDeviceTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(DEVICE_THEME_KEY, theme);
  } catch {
    // ignore
  }
}

function prefsKey(): string {
  const user = currentUser();
  return user ? `${KEY_BASE}:${user}` : KEY_BASE;
}

export function loadPrefs(): UserPrefs {
  const fallback: UserPrefs = {
    view: 'day',
    chartType: 'bar',
    trendView: 'day',
    walletCurrency: 'idr',
    usdRate: 16_000,
    usdRateAt: '',
    asetVisible: true,
    profilePicked: false,
  };
  try {
    const raw = localStorage.getItem(prefsKey());
    if (!raw) return fallback;
    const data = JSON.parse(raw) as Partial<UserPrefs>;
    const rate = Number(data.usdRate);
    return {
      view: data.view && VIEWS.includes(data.view) ? data.view : fallback.view,
      chartType: data.chartType && CHART_TYPES.includes(data.chartType) ? data.chartType : fallback.chartType,
      trendView: data.trendView && VIEWS.includes(data.trendView) ? data.trendView : fallback.trendView,
      walletCurrency: data.walletCurrency && CURRENCIES.includes(data.walletCurrency) ? data.walletCurrency : fallback.walletCurrency,
      usdRate: Number.isFinite(rate) && rate > 0 ? rate : fallback.usdRate,
      usdRateAt: typeof data.usdRateAt === 'string' ? data.usdRateAt : fallback.usdRateAt,
      asetVisible: typeof data.asetVisible === 'boolean' ? data.asetVisible : fallback.asetVisible,
      profilePicked: typeof data.profilePicked === 'boolean' ? data.profilePicked : fallback.profilePicked,
      colorTheme: data.colorTheme && COLOR_THEMES.includes(data.colorTheme) ? data.colorTheme : undefined,
      theme: data.theme && THEMES.includes(data.theme) ? data.theme : undefined,
      language: data.language === 'id' || data.language === 'en' ? data.language : undefined,
      tourSeen: typeof data.tourSeen === 'boolean' ? data.tourSeen : undefined,
    };
  } catch {
    return fallback;
  }
}

export function savePrefs(patch: Partial<UserPrefs>): void {
  try {
    const current = loadPrefs();
    localStorage.setItem(prefsKey(), JSON.stringify({ ...current, ...patch }));
  } catch {
    // ignore
  }
}
