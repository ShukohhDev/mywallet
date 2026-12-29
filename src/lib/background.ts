import { getSupabaseClient } from './supabase';
import { compressImage } from './receipts';
import { currentUser } from './auth';

const BUCKET = 'backgrounds';
const IDB_NAME = 'my-wallet-backgrounds';
const IDB_STORE = 'bg';

function openBgDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB background gagal dibuka'));
  });
}

async function saveLocalBg(user: string, dataUrl: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openBgDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(dataUrl, user);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Gagal menyimpan background lokal'));
    };
  });
}

export async function loadLocalBg(user: string): Promise<string | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openBgDb();
    return await new Promise<string | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(user);
      req.onsuccess = () => {
        db.close();
        resolve(typeof req.result === 'string' ? req.result : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function clearLocalBg(user: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openBgDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(user);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Gagal membaca gambar'));
    reader.readAsDataURL(blob);
  });
}

function sanitizePathPart(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'user';
}

export interface UploadBgResult {
  url: string;
  source: 'supabase' | 'local';
  note?: string;
}

export async function uploadBackgroundImage(file: File): Promise<UploadBgResult> {
  const user = currentUser() || 'guest';
  let compressed: Blob = file;
  try {
    compressed = await compressImage(file, 1600);
  } catch {
    // pakai file asli bila kompresi tidak tersedia
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const safeName = sanitizePathPart(user);
      const path = `${safeName}/${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(path, compressed, { contentType: 'image/jpeg', upsert: true });

      if (!uploadError) {
        const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
        if (data?.publicUrl) {
          await clearLocalBg(user);
          return { url: data.publicUrl, source: 'supabase' };
        }
      }
      const dataUrl = await blobToDataUrl(compressed);
      await saveLocalBg(user, dataUrl);
      return {
        url: dataUrl,
        source: 'local',
        note: 'Bucket "backgrounds" belum siap di Supabase, gambar disimpan sementara di browser ini.',
      };
    } catch {
      const dataUrl = await blobToDataUrl(compressed);
      await saveLocalBg(user, dataUrl);
      return {
        url: dataUrl,
        source: 'local',
        note: 'Sedang offline/gagal unggah ke Supabase, gambar disimpan di browser ini.',
      };
    }
  }

  const dataUrl = await blobToDataUrl(compressed);
  await saveLocalBg(user, dataUrl);
  return {
    url: dataUrl,
    source: 'local',
    note: 'Tersimpan lokal di browser ini.',
  };
}
