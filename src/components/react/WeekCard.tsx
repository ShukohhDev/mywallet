import { useMemo } from 'react';
import type { ChartConfiguration } from 'chart.js';
import type { AppState, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import type { NotifyFn } from '../../types/ui';
import { expenseLast7Days } from '../../lib/derive';
import { formatIDR, roundTo500 } from '../../lib/money';
import { translate } from '../../lib/i18n';
import { CHART_FONT, MUTED_COLOR } from '../../lib/chartSetup';
import { ChartCanvas } from './ui/ChartCanvas';

export function WeekCard({
  state,
  derived,
  notify,
  lang = 'id',
}: {
  state: AppState;
  derived: DerivedState;
  notify?: NotifyFn;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const week = expenseLast7Days(state);

  const rawDailyBudget =
    derived?.daily && derived.daily > 0
      ? derived.daily
      : state.allowance > 0
      ? state.mode === 'week'
        ? state.allowance / 7
        : state.allowance / 30
      : 0;
  const dailyBudget = roundTo500(rawDailyBudget);

  const spentToday = week.today.total;
  const remainingToday = Math.max(0, dailyBudget - spentToday);
  const isOver = dailyBudget > 0 && spentToday > dailyBudget;
  const ratio = dailyBudget > 0 ? spentToday / dailyBudget : 0;
  const pctUsed = Math.min(100, Math.round(ratio * 100));

  const statusLabel =
    dailyBudget <= 0
      ? translate('week.noBudget', lang)
      : isOver
      ? `${translate('week.statusOver', lang)} ${formatIDR(spentToday - dailyBudget)}`
      : ratio >= 0.8
      ? `${translate('week.statusWarning', lang)} (${pctUsed}%)`
      : `${translate('week.statusSafe', lang)} (${pctUsed}%)`;

  const statusClass =
    dailyBudget <= 0
      ? 'meter-neutral'
      : isOver
      ? 'meter-danger'
      : ratio >= 0.8
      ? 'meter-warning'
      : 'meter-safe';

  const chartConfig = useMemo<ChartConfiguration>(
    () => ({
      type: 'bar',
      data: {
        labels: week.days.map((d) => d.label),
        datasets: [
          {
            data: week.days.map((d) => d.total),
            backgroundColor: 'rgba(34, 139, 34, 0.65)',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: CHART_FONT, color: MUTED_COLOR },
          },
          y: {
            grid: { display: false },
            ticks: { font: CHART_FONT, color: MUTED_COLOR },
          },
        },
      },
    }),
    [week],
  );

  async function copySummary() {
    const body =
      week.today.total > 0
        ? [
            `${isEn ? "Today's expenses:" : 'Pengeluaran hari ini:'} ${formatIDR(week.today.total)}`,
            ...week.today.byCategory.map((item) => `- ${item.name}: ${formatIDR(item.amount)}`),
          ]
        : [isEn ? 'No expenses recorded today' : 'Belum ada pengeluaran hari ini'];
    const titleApp = isEn ? 'Pocket Money Calculator' : 'Kalkulator Uang Jajan';
    const text = [`${titleApp} · ${week.today.label}`, ...body].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      notify?.(isEn ? "Today's summary copied" : 'Ringkasan hari ini disalin');
    } catch {
      notify?.(isEn ? 'Failed to copy summary' : 'Gagal menyalin ringkasan', { error: true });
    }
  }

  return (
    <section className="card week-card" aria-label={translate('week.title', lang)}>
      <header className="card-head">
        <h2>{translate('week.title', lang)}</h2>
        <button type="button" className="btn btn-ghost btn-sm btn-copy-summary" onClick={() => void copySummary()}>
          {translate('week.copy', lang)}
        </button>
      </header>

      <div className="week-meter-slot">
        {dailyBudget > 0 && (
          <div
            className="daily-meter-block"
            style={{ margin: '8px 0 14px', padding: 12, background: 'var(--surface-2)', borderRadius: 8 }}
          >
            <div
              className="daily-meter-top"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}
            >
              <div className="daily-meter-title-wrap">
                <strong>{translate('week.meterTitle', lang)}</strong>
                <span className="muted small" style={{ marginLeft: 6 }}>
                  {week.today.label}
                </span>
              </div>
              <span className={`chip ${statusClass}`}>{statusLabel}</span>
            </div>
            <div
              className="progress-bar-track"
              style={{ height: 10, background: 'rgba(0,0,0,0.06)', borderRadius: 999, overflow: 'hidden', margin: '6px 0' }}
            >
              <div
                className={`progress-bar-fill ${statusClass}`}
                style={{ width: `${pctUsed}%`, height: '100%', borderRadius: 999 }}
              />
            </div>
            <div
              className="daily-meter-footer muted small"
              style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}
            >
              <span>
                {translate('week.spentToday', lang)}:{' '}
                <strong className="tabular-nums" style={{ color: 'var(--text)' }}>
                  {formatIDR(spentToday)}
                </strong>{' '}
                / {formatIDR(dailyBudget)}
              </span>
              <span>
                {isOver ? translate('week.overBudget', lang) : translate('week.remainingToday', lang)}:{' '}
                <strong className="tabular-nums" style={{ color: isOver ? 'var(--danger)' : 'var(--text)' }}>
                  {formatIDR(isOver ? spentToday - dailyBudget : remainingToday)}
                </strong>
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="spark-wrap">
        <ChartCanvas config={chartConfig} className="chart-week" style={{ maxHeight: 140 }} />
      </div>
      <div className="week-total">
        <span className="muted">{translate('week.total7', lang)}</span>
        <strong className="week-total-val">{formatIDR(week.total7)}</strong>
      </div>
    </section>
  );
}
