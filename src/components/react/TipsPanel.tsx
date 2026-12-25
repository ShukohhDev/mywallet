import type { Language } from '../../types/finance';
import type { TipItem } from '../../lib/tips';

export function TipsPanel({ tips = [], lang = 'id' }: { tips?: TipItem[]; lang?: Language }) {
  const isEn = lang === 'en';
  if (tips.length === 0) return null;

  return (
    <section className="card">
      <header className="card-head">
        <h2>{isEn ? 'Savings Tips' : 'Tips Hemat'}</h2>
        <span className="muted small">{isEn ? 'from your spending patterns' : 'dari pola belanjamu'}</span>
      </header>
      <ul className="tip-list">
        {tips.map((tip, idx) => (
          <li key={idx} className="tip">
            <span className="tip-icon" aria-hidden="true">→</span>
            <span>{tip.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
