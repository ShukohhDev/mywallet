import { useState } from 'react';
import type { AppState, Language } from '../../types/finance';
import type { NotifyFn, UpdateStateFn } from '../../types/ui';
import { buildDailyWaSummary, buildWhatsAppUrl, parseWhatsAppMessage } from '../../lib/whatsapp';
import { formatIDR } from '../../lib/money';
import { uid } from '../../lib/id';

export function WhatsAppCard({
  state,
  update,
  notify,
  lang = 'id',
}: {
  state: AppState;
  update: UpdateStateFn;
  notify?: NotifyFn;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const [text, setText] = useState('');
  const parsed = text.trim() ? parseWhatsAppMessage(text, state) : null;
  const waUrl = buildWhatsAppUrl(state.whatsappPhone ?? '', buildDailyWaSummary(state));

  function handleRecord() {
    if (!parsed) {
      notify?.(
        isEn
          ? 'Could not detect amount. Try: "spend 15k lunch".'
          : 'Nominal belum terbaca. Contoh: "keluar 15rb makan siang".',
        { error: true },
      );
      return;
    }
    if (parsed.kind === 'expense') {
      const expense = {
        id: uid('exp'),
        date: parsed.date,
        categoryId: parsed.categoryId,
        note: parsed.note,
        amount: parsed.amount,
      };
      update((s) => ({ ...s, expenses: [expense, ...s.expenses] }));
      notify?.(
        isEn
          ? `Expense recorded via WhatsApp (${formatIDR(parsed.amount)}).`
          : `Pengeluaran dicatat dari WhatsApp (${formatIDR(parsed.amount)}).`,
      );
    } else {
      const income = {
        id: uid('inc'),
        date: parsed.date,
        source: parsed.source,
        amount: parsed.amount,
        destination: { kind: 'jajan' as const },
      };
      update((s) => ({ ...s, incomes: [income, ...s.incomes] }));
      notify?.(
        isEn
          ? `Income recorded via WhatsApp (${formatIDR(parsed.amount)}).`
          : `Pemasukan dicatat dari WhatsApp (${formatIDR(parsed.amount)}).`,
      );
    }
    setText('');
  }

  const categoryName = parsed
    ? state.categories.find((c) => c.id === parsed.categoryId)?.name ?? parsed.categoryId
    : '';

  return (
    <section
      className="card wa-card"
      aria-label={isEn ? 'WhatsApp Quick Sync' : 'Hubungkan ke WhatsApp'}
    >
      <header className="card-head">
        <div>
          <h2>{isEn ? 'WhatsApp Quick Record' : 'Catat Cepat via WhatsApp'}</h2>
          <p className="muted small" style={{ margin: '4px 0 0' }}>
            {isEn
              ? 'Paste a WhatsApp chat message or send today’s summary straight to WhatsApp.'
              : 'Tempel pesan WhatsApp untuk langsung tercatat, atau kirim ringkasan harian ke WhatsApp.'}
          </p>
        </div>
        <a
          className="btn btn-sm btn-wa-open"
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {isEn ? 'Send to WhatsApp' : 'Kirim ke WhatsApp'}
        </a>
      </header>

      <div className="field">
        <label htmlFor="wa-message-input">
          {isEn ? 'Paste WhatsApp message' : 'Tempel pesan dari WhatsApp'}
        </label>
        <div className="inline-form">
          <input
            id="wa-message-input"
            className="input"
            placeholder={
              isEn
                ? 'e.g. spend 15k lunch or income 100k allowance'
                : 'mis. keluar 15rb makan siang atau masuk 100rb uang saku'
            }
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleRecord();
              }
            }}
          />
          <button
            type="button"
            className="btn btn-sm btn-wa-parse"
            onClick={handleRecord}
            disabled={!parsed}
          >
            {isEn ? 'Record Now' : 'Catat Sekarang'}
          </button>
        </div>
      </div>

      {parsed && (
        <div className="wa-preview" role="status">
          <span className={`chip ${parsed.kind === 'income' ? 'wa-chip-income' : 'wa-chip-expense'}`}>
            {parsed.kind === 'income'
              ? isEn ? 'Income' : 'Pemasukan'
              : isEn ? 'Expense' : 'Pengeluaran'}
          </span>
          <strong>{formatIDR(parsed.amount)}</strong>
          <span className="muted small">
            {parsed.note}
            {parsed.kind === 'expense' ? ` · ${categoryName}` : ''}
          </span>
        </div>
      )}
    </section>
  );
}
