import { useEffect, useRef, useState } from 'react';
import type { Language } from '../../../types/finance';
import { getReceipt } from '../../../lib/receipts';
import { lockBodyScroll } from '../../../lib/scrollLock';

export function ReceiptView({ id, lang = 'id' }: { id: string; lang?: Language }) {
  const isEn = lang === 'en';
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const unlockRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
      if (unlockRef.current) {
        unlockRef.current();
        unlockRef.current = null;
      }
    };
  }, [url]);

  if (!id) return null;
  if (missing) {
    return <span className="muted small">{isEn ? 'Receipt missing' : 'Bukti hilang'}</span>;
  }

  function closeModal() {
    if (url) URL.revokeObjectURL(url);
    setUrl(null);
    if (unlockRef.current) {
      unlockRef.current();
      unlockRef.current = null;
    }
  }

  async function openModal() {
    const blob = await getReceipt(id);
    if (!blob) {
      setMissing(true);
      return;
    }
    const nextUrl = URL.createObjectURL(blob);
    unlockRef.current = lockBodyScroll();
    setUrl(nextUrl);
  }

  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm btn-view-receipt" onClick={() => void openModal()}>
        {isEn ? 'Receipt' : 'Bukti'}
      </button>
      {url && (
        <div
          className="overlay receipt-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if ((e.target as HTMLElement).classList.contains('receipt-img')) return;
            closeModal();
          }}
        >
          <img
            className="receipt-img"
            src={url}
            alt={isEn ? 'Transaction receipt' : 'Bukti transaksi'}
          />
          <button type="button" className="btn receipt-close" onClick={closeModal}>
            {isEn ? 'Close' : 'Tutup'}
          </button>
        </div>
      )}
    </>
  );
}
