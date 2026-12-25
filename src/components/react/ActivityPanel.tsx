import type { AppState, Language } from '../../types/finance';
import type { ActivityKind } from '../../lib/activity';

function formatTime(ts: number, lang: Language): string {
  if (!Number.isFinite(ts) || ts <= 0) return '-';
  return new Date(ts).toLocaleString(lang === 'en' ? 'en-US' : 'id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getKindLabel(kind: ActivityKind, lang: Language): string {
  if (lang === 'en') {
    switch (kind) {
      case 'pemasukan': return 'Income';
      case 'pengeluaran': return 'Expense';
      case 'login': return 'Sign In';
      case 'logout': return 'Sign Out';
    }
  }
  switch (kind) {
    case 'pemasukan': return 'Pemasukan';
    case 'pengeluaran': return 'Pengeluaran';
    case 'login': return 'Masuk';
    case 'logout': return 'Keluar';
  }
}

export function ActivityPanel({
  state,
  lang = 'id',
}: {
  state: Pick<AppState, 'activity'>;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const items = state.activity || [];

  return (
    <section className="card activity-panel">
      <header className="card-head">
        <h2>{isEn ? 'Activity Log' : 'Catatan Aktivitas'}</h2>
        <span className="muted small">
          {items.length} {isEn ? (items.length === 1 ? 'entry' : 'entries') : 'entri'}
        </span>
      </header>
      {items.length === 0 ? (
        <p className="empty">
          {isEn
            ? 'No activity history yet. Income, expenses, and login activities will appear here.'
            : 'Belum ada riwayat aktivitas nih. Transaksi masuk, keluar, dan login kamu bakal nongol di sini.'}
        </p>
      ) : (
        <ul className="activity-list">
          {items.map((item) => (
            <li key={item.id} className="activity-item">
              <span className={`activity-kind activity-${item.kind}`}>
                {getKindLabel(item.kind, lang)}
              </span>
              <span className="activity-text">{item.text}</span>
              <span className="activity-time muted small">{formatTime(item.ts, lang)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
