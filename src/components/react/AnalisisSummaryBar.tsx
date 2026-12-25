import type { AppState, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import { healthScore } from '../../lib/health';
import '../../styles/beranda-modern.css';

export interface AnalisisSummaryBarProps {
  state: AppState;
  derived: DerivedState;
  lang: Language;
}

export function AnalisisSummaryBar({ state, derived, lang }: AnalisisSummaryBarProps) {
  const isEn = lang === 'en';
  const health = healthScore(state, derived, new Date(), lang);
  const tone = health.score >= 70 ? 'ok' : health.score >= 45 ? 'warn' : 'danger';

  return (
    <section className="bento-wrap" aria-label={isEn ? 'Analytics Overview' : 'Ringkasan Analisis'}>
      <header className="bento-hero">
        <div className="bento-hero-left">
          <div className="bento-hero-eyebrow">
            <span>{isEn ? 'Analytics' : 'Analisis Keuangan'}</span>
            <span className={`bento-pill bento-pill-${tone}`}>
              {health.score}/100 · {health.grade}
            </span>
          </div>
          <h2 className="bento-hero-title">
            {isEn ? 'Health Score & Trends' : 'Skor Kesehatan & Tren'}
          </h2>
          <p className="bento-hero-sub">
            {isEn
              ? 'Review cashflow trends, budget compliance, and what-if simulations.'
              : 'Lihat skor kesehatan finansial, grafik arus kas, dan simulasi bagaimana kalau.'}
          </p>
        </div>
      </header>

      <div className="bento-alloc-list">
        {health.indicators.map((ind) => {
          const indTone = ind.score >= 70 ? 'var(--accent)' : ind.score >= 45 ? '#f59e0b' : '#ef4444';
          return (
            <div key={ind.id} className="bento-alloc-item">
              <div className="bento-alloc-top">
                <span>{ind.label}</span>
                <strong>{ind.score}%</strong>
              </div>
              <div className="bento-progress" style={{ height: 6 }}>
                <div className="bento-progress-fill" style={{ width: `${ind.score}%`, background: indTone }} />
              </div>
              <span className="muted small" style={{ fontSize: 11.5 }}>{ind.detail}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
