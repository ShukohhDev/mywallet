/**
 * TypeScript API Client untuk backend Rust Axum (`crates/backend-api`).
 * Semua endpoint terlindungi memakai Bearer JWT dan format error konsisten `{ error: { code, message } }`.
 */
import type { AppState, Category, Expense, SweepSummary } from '../types/finance';
import type { ReportStatus, UserReport } from './reports';

const API_URL_KEY = 'kalkulator-duitmu:rust_api_url';
const TOKEN_KEY = 'kalkulator-duitmu:rust_jwt';
const DEFAULT_API_URL = 'http://localhost:8000';

export function getRustApiUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_API_URL;
  const stored = window.localStorage.getItem(API_URL_KEY)?.trim();
  if (stored) return stored.replace(/\/+$/, '');
  const envUrl = (import.meta.env?.VITE_RUST_API_URL as string | undefined)?.trim();
  return (envUrl || DEFAULT_API_URL).replace(/\/+$/, '');
}

export function setRustApiUrl(url: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(API_URL_KEY, url.trim().replace(/\/+$/, ''));
}

export function getRustToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setRustToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getRustToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

function parseErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') return fallback;
  const err = (body as { error?: unknown }).error;
  if (typeof err === 'string') return err;
  if (err && typeof err === 'object' && typeof (err as { message?: unknown }).message === 'string') {
    return (err as { message: string }).message;
  }
  return fallback;
}

export async function isRustServerOnline(timeoutMs = 2000): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${getRustApiUrl()}/api/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function rustRegister(username: string, password: string) {
  const res = await fetch(`${getRustApiUrl()}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const body = await res.json();
  if (res.ok && body.token) setRustToken(body.token);
  return { ok: res.ok, ...body, errorMessage: res.ok ? undefined : parseErrorMessage(body, 'Registrasi gagal.') };
}

export async function rustLogin(username: string, password: string) {
  const res = await fetch(`${getRustApiUrl()}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const body = await res.json();
  if (res.ok && body.token) setRustToken(body.token);
  return { ok: res.ok, ...body, errorMessage: res.ok ? undefined : parseErrorMessage(body, 'Login gagal.') };
}

export async function rustChangePassword(oldPassword: string, newPassword: string): Promise<string | null> {
  const res = await fetch(`${getRustApiUrl()}/api/auth/change-password`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ oldPassword, newPassword }),
  });
  const body = await res.json();
  return res.ok ? null : parseErrorMessage(body, 'Gagal mengubah kata sandi.');
}

export async function rustPushSync(state: unknown): Promise<{ success: boolean; updatedAt?: string; error?: string }> {
  const res = await fetch(`${getRustApiUrl()}/api/sync/push`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ data: state }),
  });
  const body = await res.json();
  if (!res.ok || !body.success) {
    return { success: false, error: parseErrorMessage(body, 'Gagal sinkronisasi ke backend Rust.') };
  }
  return { success: true, updatedAt: body.updated_at };
}

export async function rustPullSync(): Promise<{ success: boolean; state?: AppState; updatedAt?: string; error?: string }> {
  const res = await fetch(`${getRustApiUrl()}/api/sync/pull`, {
    headers: authHeaders(),
  });
  const body = await res.json();
  if (!res.ok || !body.success) {
    return { success: false, error: parseErrorMessage(body, 'Data belum tersedia di backend Rust.') };
  }
  return { success: true, state: body.state as AppState, updatedAt: body.updated_at };
}

export async function rustCreateReport(input: { type: string; page?: string; message: string }): Promise<{ ok: boolean; report?: UserReport; error?: string }> {
  const res = await fetch(`${getRustApiUrl()}/api/reports`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(input),
  });
  const body = await res.json();
  if (!res.ok) return { ok: false, error: parseErrorMessage(body, 'Gagal mengirim laporan.') };
  return { ok: true, report: body.report as UserReport };
}

export async function rustListReports(): Promise<UserReport[]> {
  const res = await fetch(`${getRustApiUrl()}/api/reports`, { headers: authHeaders() });
  if (!res.ok) return [];
  const body = await res.json();
  return Array.isArray(body.reports) ? (body.reports as UserReport[]) : [];
}

export async function rustUpdateReport(id: string, patch: { status?: ReportStatus; adminReply?: string }): Promise<string | null> {
  const res = await fetch(`${getRustApiUrl()}/api/reports/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(patch),
  });
  const body = await res.json();
  return res.ok ? null : parseErrorMessage(body, 'Gagal memperbarui laporan.');
}

export async function rustDeleteReport(id: string): Promise<string | null> {
  const res = await fetch(`${getRustApiUrl()}/api/reports/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  const body = await res.json();
  return res.ok ? null : parseErrorMessage(body, 'Gagal menghapus laporan.');
}

export async function rustAdminListUsers() {
  const res = await fetch(`${getRustApiUrl()}/api/admin/users`, { headers: authHeaders() });
  if (!res.ok) return [];
  const body = await res.json();
  return Array.isArray(body.users) ? body.users : [];
}

export async function rustAdminUpdateRole(username: string, role: 'user' | 'admin'): Promise<string | null> {
  const res = await fetch(`${getRustApiUrl()}/api/admin/users/${encodeURIComponent(username)}/role`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ role }),
  });
  const body = await res.json();
  return res.ok ? null : parseErrorMessage(body, 'Gagal mengubah role pengguna.');
}

export async function rustComputeSweep(params: {
  categories: Pick<Category, 'id' | 'name' | 'ratio' | 'off'>[];
  expenses: Pick<Expense, 'categoryId' | 'amount' | 'date'>[];
  allowance: number;
  fromISO: string;
  toISO: string;
}): Promise<SweepSummary> {
  const res = await fetch(`${getRustApiUrl()}/api/calc/sweep`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Gagal menghitung sweep di backend Rust.');
  return (await res.json()) as SweepSummary;
}
