import { createClient, type SupabaseClient } from '@supabase/supabase-js';
const CONFIG_KEY = 'kalkulator-duitmu:supabase_config';
const DEFAULT_SUPABASE_URL = 'https://xnbtiskribahrsvahfuz.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhuYnRpc2tyaWJhaHJzdmFoZnV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEzODI3NjIsImV4cCI6MjEwNjk1ODc2Mn0.htxJa9veUiKnlXtUgPPj0y9QIH6WNiXnQhpOBMq0hTk';

export interface SupabaseDatabase {
  public: {
    Tables: {
      app_users: {
        Row: { username: string; salt: string; hash: string; role: string; created_at: string; last_login: string };
        Insert: { username: string; salt: string; hash: string; role?: string; created_at?: string; last_login?: string };
        Update: Partial<{ username: string; salt: string; hash: string; role: string; created_at: string; last_login: string }>;
        Relationships: [];
      };
      user_data: {
        Row: { username: string; data: unknown; updated_at: string };
        Insert: { username: string; data: unknown; updated_at?: string };
        Update: Partial<{ username: string; data: unknown; updated_at: string }>;
        Relationships: [];
      };
      user_reports: {
        Row: { id: string; username: string; type: string; page: string | null; message: string; status: string; admin_reply: string | null; replied_at: string | null; created_at: string };
        Insert: { id?: string; username: string; type: string; page?: string | null; message: string; status?: string; admin_reply?: string | null; replied_at?: string | null; created_at?: string };
        Update: Partial<{ type: string; page: string | null; message: string; status: string; admin_reply: string | null; replied_at: string | null }>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
export function getSupabaseConfig() {
    if (import.meta.env?.MODE === 'test') {
        return { url: '', anonKey: '' };
    }
    const envUrl = import.meta.env?.VITE_SUPABASE_URL?.trim() ?? '';
    const envKey = import.meta.env?.VITE_SUPABASE_ANON_KEY?.trim() ?? '';
    if (envUrl && envKey) {
        return { url: envUrl, anonKey: envKey };
    }
    try {
        const raw = localStorage.getItem(CONFIG_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (typeof parsed.url === 'string' && typeof parsed.anonKey === 'string' && parsed.url && parsed.anonKey) {
                return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim() };
            }
        }
    }
    catch {
        // abaikan kesalahan storage
    }
    // Gunakan kredensial cloud default agar sinkronisasi akun antar-deployment otomatis
    return { url: DEFAULT_SUPABASE_URL, anonKey: DEFAULT_SUPABASE_ANON_KEY };
}
export function setSupabaseConfig(url: string, anonKey: string): void {
    try {
        localStorage.setItem(CONFIG_KEY, JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() }));
        cachedClient = null;
    }
    catch {
        // abaikan kesalahan storage
    }
}
export function clearSupabaseConfig() {
    try {
        localStorage.removeItem(CONFIG_KEY);
        cachedClient = null;
    }
    catch {
        // abaikan kesalahan storage
    }
}
let cachedClient: SupabaseClient<SupabaseDatabase> | null = null;
export function getSupabaseClient(): SupabaseClient<SupabaseDatabase> | null {
    if (cachedClient)
        return cachedClient;
    const config = getSupabaseConfig();
    if (!config.url || !config.anonKey)
        return null;
    try {
        cachedClient = createClient<SupabaseDatabase>(config.url, config.anonKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
            },
        });
        return cachedClient;
    }
    catch {
        return null;
    }
}
export function isSupabaseConfigured() {
    const config = getSupabaseConfig();
    return Boolean(config.url && config.anonKey);
}
