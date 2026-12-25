import { useRef, useState } from 'react';
import type { AppState, Language } from '../../types/finance';
import type { CloudStatus } from '../../store';
import type { NotifyFn } from '../../types/ui';
import { exportXlsx } from '../../lib/xlsx';
import { sanitize } from '../../lib/storage';

function DownloadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v10m0 0 4-4m-4 4-4-4" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 13V3m0 0 4 4m-4-4L8 7" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

function SheetIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 10h18M9 10v10M15 10v10" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

function CloudIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
    </svg>
  );
}

export function DataControls({
  state,
  saved,
  onImport,
  onReset,
  notify,
  cloudStatus = 'idle',
  lastSyncTime,
  onSyncNow,
  onPullNow,
  lang = 'id',
}: {
  state: AppState;
  saved?: boolean;
  onImport?: (s: AppState) => void;
  onReset?: () => void;
  notify?: NotifyFn;
  cloudStatus?: CloudStatus;
  lastSyncTime?: string | null;
  onSyncNow?: () => Promise<boolean>;
  onPullNow?: () => Promise<boolean>;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const [syncBusy, setSyncBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  function download(filename: string, blob: Blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportFile() {
    download(
      `kalkulator-duitmu-${new Date().toISOString().slice(0, 10)}.json`,
      new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }),
    );
    notify?.(isEn ? 'Backup saved (.json).' : 'Cadangan tersimpan (.json).');
  }

  async function exportExcel() {
    try {
      await exportXlsx(state);
      notify?.(isEn ? 'Excel file ready to download (.xlsx).' : 'File Excel siap diunduh (.xlsx).');
    } catch {
      notify?.(isEn ? 'Failed to generate Excel file.' : 'Gagal membuat file Excel.', { error: true });
    }
  }

  function importFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = sanitize(JSON.parse(String(reader.result)));
        onImport?.(parsed);
        notify?.(isEn ? 'Data restored from backup.' : 'Data dipulihkan dari cadangan.');
      } catch {
        notify?.(
          isEn
            ? 'Invalid file, please choose a .json backup file.'
            : 'File tidak valid, pilih file cadangan .json.',
          { error: true },
        );
      }
    };
    reader.readAsText(file);
  }

  function reset() {
    const confirmMessage = isEn
      ? 'Are you sure you want to delete all data (allowance, expenses, savings goals)? This action cannot be undone.'
      : 'Yakin mau hapus semua data (uang jajan, catatan belanja, target nabung)? Tindakan ini gak bisa dibatalkan ya.';
    if (window.confirm(confirmMessage)) {
      onReset?.();
      notify?.(isEn ? 'All data successfully cleared.' : 'Semua data berhasil dibersihkan.');
    }
  }

  async function handleManualSync() {
    if (!onSyncNow || syncBusy) return;
    setSyncBusy(true);
    const ok = await onSyncNow();
    setSyncBusy(false);
    if (ok) {
      notify?.(isEn ? 'Data synced to cloud successfully!' : 'Data berhasil disinkronkan ke cloud!');
    } else {
      notify?.(isEn ? 'Failed to sync data to cloud.' : 'Gagal menyinkronkan data ke cloud.', { error: true });
    }
  }

  async function handleManualPull() {
    if (!onPullNow || syncBusy) return;
    const confirmMessage = isEn
      ? 'Load latest data from cloud? Unsynced local records will be overwritten.'
      : 'Muat data terbaru dari cloud? Catatan lokal yang belum tersinkron bakal ditimpa data cloud ya.';
    if (!window.confirm(confirmMessage)) return;
    setSyncBusy(true);
    const ok = await onPullNow();
    setSyncBusy(false);
    if (ok) {
      notify?.(isEn ? 'Latest data loaded from cloud!' : 'Data terbaru berhasil dimuat dari cloud!');
    } else {
      notify?.(isEn ? 'Failed to load data from cloud.' : 'Gagal memuat data dari cloud.', { error: true });
    }
  }

  function formatLastSync(iso: string | null | undefined) {
    if (!iso) return null;
    try {
      return new Date(iso).toLocaleTimeString(isEn ? 'en-US' : 'id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return null;
    }
  }

  return (
    <section className="card data-controls-panel">
      <header className="card-head">
        <h2>{isEn ? 'Data & Backup' : 'Data & Cadangan'}</h2>
        <span className={`save-state${saved ? ' save-ok' : ''}`}>
          {saved
            ? isEn ? 'Saved automatically' : 'Tersimpan otomatis'
            : isEn ? 'Saving…' : 'Menyimpan…'}
        </span>
      </header>

      {cloudStatus !== 'disabled' && (
        <div className="cloud-sync-box">
          <div className="cloud-sync-header">
            <span className="cloud-sync-icon">
              <CloudIcon />
            </span>
            <div className="cloud-sync-details">
              <strong>
                {isEn ? 'Cross-Device Cloud Sync' : 'Sinkronisasi Cloud Antar-Perangkat'}
              </strong>
              <p className="muted small">
                {cloudStatus === 'syncing' || syncBusy
                  ? isEn
                    ? 'Syncing data to server...'
                    : 'Sedang menyinkronkan data ke server...'
                  : cloudStatus === 'synced'
                  ? isEn
                    ? `Data synced automatically${lastSyncTime ? ` · Last synced at ${formatLastSync(lastSyncTime)}` : ''}`
                    : `Data tersinkron otomatis${lastSyncTime ? ` · Terakhir pkl ${formatLastSync(lastSyncTime)}` : ''}`
                  : cloudStatus === 'error'
                  ? isEn
                    ? 'Sync failed (check connection)'
                    : 'Gagal menyinkronkan (periksa koneksi)'
                  : isEn
                  ? 'Active automatically on each change'
                  : 'Aktif otomatis setiap perubahan'}
              </p>
            </div>
            <span className={`cloud-pill-status cloud-pill-${cloudStatus}`}>
              {cloudStatus === 'synced'
                ? isEn ? 'Synced' : 'Tersinkron'
                : cloudStatus === 'syncing'
                ? isEn ? 'Syncing' : 'Menyinkron'
                : isEn ? 'Ready' : 'Siap'}
            </span>
          </div>
          <div className="cloud-sync-actions">
            <button
              type="button"
              className="btn btn-sm btn-manual-sync"
              disabled={syncBusy || cloudStatus === 'syncing'}
              onClick={() => void handleManualSync()}
            >
              {syncBusy
                ? isEn ? 'Syncing...' : 'Menyinkronkan...'
                : isEn ? 'Sync Now' : 'Sinkronkan Sekarang'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-manual-pull"
              disabled={syncBusy || cloudStatus === 'syncing'}
              onClick={() => void handleManualPull()}
            >
              {isEn ? 'Pull from Cloud' : 'Unduh dari Cloud'}
            </button>
          </div>
        </div>
      )}

      <div className="data-list">
        <button type="button" className="data-action btn-export-json" onClick={exportFile}>
          <span className="data-action-icon">
            <DownloadIcon />
          </span>
          <span className="data-action-text">
            <strong className="data-action-title">{isEn ? 'Backup' : 'Cadangkan'}</strong>
            <span className="data-action-desc">{isEn ? 'Save copy (.json)' : 'Simpan salinan (.json)'}</span>
          </span>
        </button>
        <button
          type="button"
          className="data-action btn-import-json"
          onClick={() => fileRef.current?.click()}
        >
          <span className="data-action-icon">
            <UploadIcon />
          </span>
          <span className="data-action-text">
            <strong className="data-action-title">{isEn ? 'Restore' : 'Pulihkan'}</strong>
            <span className="data-action-desc">{isEn ? 'Open backup file' : 'Buka file cadangan'}</span>
          </span>
        </button>
        <button type="button" className="data-action btn-export-excel" onClick={() => void exportExcel()}>
          <span className="data-action-icon">
            <SheetIcon />
          </span>
          <span className="data-action-text">
            <strong className="data-action-title">Excel</strong>
            <span className="data-action-desc">{isEn ? 'Export transactions (.xlsx)' : 'Ekspor transaksi (.xlsx)'}</span>
          </span>
        </button>
        <button type="button" className="data-action data-action-danger btn-reset-data" onClick={reset}>
          <span className="data-action-icon">
            <TrashIcon />
          </span>
          <span className="data-action-text">
            <strong className="data-action-title">{isEn ? 'Delete all' : 'Hapus semua'}</strong>
            <span className="data-action-desc">{isEn ? 'Permanent' : 'Permanen'}</span>
          </span>
        </button>
      </div>

      <input
        ref={fileRef}
        className="file-input-backup"
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) importFile(file);
          e.target.value = '';
        }}
      />
    </section>
  );
}
