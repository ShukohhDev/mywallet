import { useRef, useState } from 'react';
import type { Language } from '../../types/finance';
import type { NotifyFn } from '../../types/ui';
import { sendUserReport } from '../../lib/reports';
import { currentUser } from '../../lib/auth';

const TYPES = [
  { value: 'Bug', labelId: 'Bug', labelEn: 'Bug' },
  { value: 'Kritik', labelId: 'Kritik', labelEn: 'Critique' },
  { value: 'Saran', labelId: 'Saran', labelEn: 'Suggestion' },
];

function currentSection(): string {
  const active = document.querySelector('.section.active h1, .section.active h2, .section.active h3');
  const fallback = document.getElementById(location.hash.slice(1))?.querySelector('h1, h2, h3');
  return (active ?? fallback)?.textContent?.trim() ?? 'beranda';
}

export function ReportIssueCard({
  notify,
  lang = 'id',
}: {
  notify?: NotifyFn;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const [type, setType] = useState('Bug');
  const [message, setMessage] = useState('');
  const [page, setPage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const lastSubmitRef = useRef(0);

  async function handleSend() {
    if (honeypot) {
      notify?.(isEn ? 'Report processed.' : 'Laporan diproses.');
      return;
    }

    const now = Date.now();
    if (now - lastSubmitRef.current < 5000) {
      notify?.(
        isEn
          ? 'Please wait a few seconds before sending another report.'
          : 'Mohon tunggu beberapa detik sebelum mengirim laporan lagi.',
        { error: true },
      );
      return;
    }

    if (!message.trim()) {
      notify?.(isEn ? 'Please describe the issue first.' : 'Tulis dulu masalahnya.', { error: true });
      return;
    }

    setSubmitting(true);
    try {
      const username = currentUser() || (isEn ? 'Anonymous' : 'Anonim');
      const err = await sendUserReport({
        username,
        type,
        page: page.trim() || currentSection(),
        message: message.trim(),
      });

      if (err) {
        notify?.(err, { error: true });
      } else {
        notify?.(
          isEn
            ? 'Report sent to administrator successfully!'
            : 'Laporan berhasil dikirim ke pemilik website!',
        );
        setMessage('');
        setPage('');
        lastSubmitRef.current = now;
      }
    } catch {
      notify?.(isEn ? 'Failed to send report.' : 'Gagal mengirim laporan.', { error: true });
    } finally {
      setSubmitting(false);
    }
  }

  async function copy() {
    if (!message.trim()) {
      notify?.(isEn ? 'Please describe the issue first.' : 'Tulis dulu masalahnya.', { error: true });
      return;
    }
    const template = [
      `[${type}] Kalkulator Uang Jajan`,
      `Browser: ${navigator.userAgent}`,
      `Halaman: ${page.trim() || currentSection()}`,
      '',
      `Pesan: ${message.trim()}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(template);
      notify?.(
        isEn
          ? 'Report copied to clipboard. Paste to GitHub Issues.'
          : 'Laporan disalin ke clipboard. Tempel ke GitHub Issues.',
      );
    } catch {
      notify?.(isEn ? 'Failed to copy report' : 'Gagal menyalin laporan', { error: true });
    }
  }

  return (
    <section
      className="card report-issue-card"
      aria-label={isEn ? 'Report an Issue' : 'Laporkan Masalah'}
    >
      <header className="card-head">
        <h2>{isEn ? 'Report an Issue' : 'Laporkan Masalah'}</h2>
      </header>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="issue-type">{isEn ? 'Type' : 'Jenis'}</label>
          <select
            id="issue-type"
            className="input"
            title={isEn ? 'Select Issue Type' : 'Pilih Jenis Laporan'}
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {isEn ? item.labelEn : item.labelId}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="issue-page">{isEn ? 'Page (optional)' : 'Halaman (opsional)'}</label>
          <input
            id="issue-page"
            className="input"
            placeholder={isEn ? 'automatic: active page' : 'otomatis: halaman aktif'}
            value={page}
            onChange={(e) => setPage(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="issue-message">{isEn ? 'Describe the issue' : 'Ceritakan masalahnya'}</label>
          <textarea
            id="issue-message"
            className="input"
            rows={4}
            placeholder={
              isEn
                ? 'Found a bug, critique, or have an idea? Describe what happened and steps to reproduce...'
                : 'Ada bug, kritik, atau ide baru nih? Ceritakan apa yang terjadi dan langkah-langkahnya ya...'
            }
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
        <div style={{ display: 'none' }} aria-hidden="true">
          <label htmlFor="issue-website">Website</label>
          <input
            id="issue-website"
            type="text"
            value={honeypot}
            tabIndex={-1}
            autoComplete="off"
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>
        <div className="form-actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary btn-send-report"
            disabled={submitting}
            onClick={() => void handleSend()}
          >
            {submitting
              ? isEn ? 'Sending...' : 'Mengirim...'
              : isEn ? 'Send Report' : 'Kirim Laporan'}
          </button>
          <button type="button" className="btn btn-secondary btn-copy-report" onClick={() => void copy()}>
            {isEn ? 'Copy report' : 'Salin laporan'}
          </button>
        </div>
      </div>
      <p className="muted small">
        {isEn
          ? 'Your report will be sent directly to the site administrator, or you can copy the text.'
          : 'Laporanmu bakal langsung masuk ke admin website ini, atau kamu juga bisa salin teksnya.'}
      </p>
    </section>
  );
}
