import type { AppState, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import { healthScore } from '../../lib/health';

function getScoreColor(score: number): string {
  if (score >= 85) return 'var(--ok)';
  if (score >= 70) return 'var(--ok)';
  if (score >= 50) return 'var(--warn)';
  return 'var(--danger)';
}

export function HealthCard({
  state,
  derived,
  lang = 'id',
}: {
  state: AppState;
  derived: DerivedState;
  lang?: Language;
}) {
  const result = healthScore(state, derived, new Date(), lang);
  const color = getScoreColor(result.score);
  const circumference = 2 * Math.PI * 40;
  const progress = (result.score / 100) * circumference;

  return (
    <section
      className="card health-card"
      aria-label={lang === 'en' ? 'Financial health score' : 'Skor kesehatan keuangan'}
    >
      <header className="card-head">
        <h2>{lang === 'en' ? 'Financial Health Score' : 'Skor Kesehatan Keuangan'}</h2>
      </header>

      <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginBottom: 20, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: 100, height: 100, flexShrink: 0 }}>
          <svg width="100" height="100" style={{ transform: 'rotate(-90deg)' }}>
            <circle cx="50" cy="50" r="40" fill="none" stroke="var(--surface-3)" strokeWidth="8" />
            <circle
              cx="50"
              cy="50"
              r="40"
              fill="none"
              stroke={color}
              strokeWidth="8"
              strokeDasharray={`${progress} ${circumference}`}
              strokeLinecap="round"
              style={{ transition: 'stroke-dasharray 0.8s ease' }}
            />
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <strong className="health-score" style={{ color, fontSize: 24, lineHeight: 1 }}>
              {result.score}
            </strong>
            <span style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600, marginTop: 2 }}>/100</span>
          </div>
        </div>

        <div style={{ flex: 1, minWidth: 160 }}>
          <p className="health-grade" style={{ color, margin: '0 0 6px', fontSize: 16, fontWeight: 700 }}>
            {result.grade}
          </p>
          <p className="muted small" style={{ margin: 0, lineHeight: 1.5 }}>
            {lang === 'en'
              ? 'This score is automatically calculated from how you allocate, save, and manage your spending habits.'
              : 'Skor ini dinilai otomatis dari caramu ngatur alokasi, nabung, dan nahan pengeluaran.'}
          </p>
        </div>
      </div>

      <ul className="rec-list">
        {result.indicators.map((item, idx) => (
          <li key={idx}>
            <span>
              {item.label}
              <span className="muted small"> · {item.detail}</span>
            </span>
            <strong
              style={{
                color: item.score < 50 ? 'var(--danger)' : item.score >= 80 ? 'var(--ok)' : 'var(--warn)',
                fontSize: 15,
              }}
            >
              {item.score}
            </strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
