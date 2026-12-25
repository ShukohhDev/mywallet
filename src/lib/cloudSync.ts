import { getSupabaseClient } from './supabase';
import { sanitize } from './storage';
import { getRustToken, isRustServerOnline, rustPullSync, rustPushSync } from './rustApi';

export async function pushStateToCloud(
  username: string,
  state: unknown,
): Promise<{ success: boolean; updatedAt?: string; error?: string }> {
  const cleanName = username.trim();
  if (!cleanName) {
    return { success: false, error: 'Nama pengguna tidak valid' };
  }

  // 1. Utamakan Backend Rust Axum (JWT-authenticated) bila server aktif & token tersedia
  const rustOnline = Boolean(getRustToken()) && (await isRustServerOnline());
  let rustResult: { success: boolean; updatedAt?: string; error?: string } | null = null;
  if (rustOnline) {
    rustResult = await rustPushSync(state);
  }

  // 2. Sinkronisasi cadangan ke Supabase jika terkonfigurasi
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const nowIso = new Date().toISOString();
      const { error } = await supabase
        .from('user_data')
        .upsert(
          {
            username: cleanName,
            data: state,
            updated_at: nowIso,
          },
          { onConflict: 'username' },
        );
      if (!error) {
        return { success: true, updatedAt: nowIso };
      }
    } catch {
      // ignore Supabase errors when offline
    }
  }

  if (rustResult && rustResult.success) {
    return rustResult;
  }
  if (!supabase && !rustOnline) {
    return { success: false, error: 'Layanan cloud tidak terhubung' };
  }
  return rustResult || { success: false, error: 'Gagal sinkronisasi data' };
}

export async function pullStateFromCloud(
  username: string,
): Promise<{ success: boolean; state?: ReturnType<typeof sanitize>; updatedAt?: string; error?: string }> {
  const cleanName = username.trim();
  if (!cleanName) {
    return { success: false, error: 'Nama pengguna tidak valid' };
  }

  // 1. Utamakan Backend Rust Axum (JWT-authenticated)
  if (getRustToken() && (await isRustServerOnline())) {
    const rustRes = await rustPullSync();
    if (rustRes.success && rustRes.state) {
      return {
        success: true,
        state: sanitize(rustRes.state),
        updatedAt: rustRes.updatedAt,
      };
    }
  }

  // 2. Fallback ke Supabase jika server Rust offline / belum ada token
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, error: 'Layanan cloud tidak terhubung' };
  }
  try {
    const { data, error } = await supabase
      .from('user_data')
      .select('data, updated_at')
      .ilike('username', cleanName.replace(/([%_\\])/g, '\\$1'))
      .maybeSingle();
    if (error) {
      return { success: false, error: error.message };
    }
    if (!data || !data.data) {
      return { success: false, error: 'Belum ada data di cloud untuk akun ini' };
    }
    return {
      success: true,
      state: sanitize(data.data),
      updatedAt: data.updated_at,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Kesalahan jaringan';
    return { success: false, error: msg };
  }
}
