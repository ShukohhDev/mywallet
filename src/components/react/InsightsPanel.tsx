import type { Language } from '../../types/finance';
import type { InsightItem } from '../../lib/insights';
import { AlertIcon, CheckIcon } from './icons';

function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

export function InsightsPanel({
  insights = [],
  lang = 'id',
}: {
  insights?: InsightItem[];
  lang?: Language;
}) {
  const isEn = lang === 'en';
  if (insights.length === 0) return null;

  return (
    <section className="card">
      <header className="card-head">
        <h2>{isEn ? 'Automatic Suggestions' : 'Saran Otomatis'}</h2>
        <span className="muted small">{isEn ? 'calculated from your records' : 'dihitung dari catatanmu'}</span>
      </header>
      <ul className="insight-list">
        {insights.map((item, idx) => (
          <li key={`${item.tone}-${idx}`} className={`insight insight-${item.tone}`}>
            <span className="insight-icon" aria-hidden="true">
              {item.tone === 'warn' ? <AlertIcon /> : item.tone === 'good' ? <CheckIcon /> : <InfoIcon />}
            </span>
            <span>{item.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
