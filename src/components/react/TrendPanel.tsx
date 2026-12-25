import { useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import type { AppState, Language, ViewGranularity } from '../../types/finance';
import { buildCashflow } from '../../lib/derive';
import { CHART_FONT, EXPENSE_COLOR, MUTED_COLOR } from '../../lib/chartSetup';
import { loadPrefs, savePrefs } from '../../lib/prefs';
import { formatIDR } from '../../lib/money';
import { nowDate } from '../../lib/obligations';
import { ChartCanvas } from './ui/ChartCanvas';

export function TrendPanel({ state, lang = 'id' }: { state: AppState; lang?: Language }) {
  const isEn = lang === 'en';
  const expenseCatIds = new Set(state.expenses.map((e) => e.categoryId));
  const list = state.categories.filter((c) => (c.ratio > 0 && !c.off) || expenseCatIds.has(c.id));
  const trendCategories = list.length > 0 ? list : state.categories;

  const [categoryId, setCategoryId] = useState(
    trendCategories.find((c) => c.ratio > 0 && !c.off)?.id ?? trendCategories[0]?.id ?? 'makan',
  );
  const [view, setView] = useState<ViewGranularity>(() => loadPrefs().trendView || 'month');

  const activeCategoryId = trendCategories.some((c) => c.id === categoryId)
    ? categoryId
    : trendCategories[0]?.id ?? 'makan';

  const expenses = useMemo(
    () => state.expenses.filter((item) => item.categoryId === activeCategoryId),
    [state.expenses, activeCategoryId],
  );
  const series = useMemo(() => buildCashflow([], expenses, view, nowDate()), [expenses, view]);
  const total = series.expense.reduce((sum, value) => sum + value, 0);
  const active = state.categories.find((category) => category.id === activeCategoryId);

  const views: Array<{ id: ViewGranularity; label: string }> = [
    { id: 'day', label: isEn ? 'Daily' : 'Harian' },
    { id: 'week', label: isEn ? 'Weekly' : 'Mingguan' },
    { id: 'month', label: isEn ? 'Monthly' : 'Bulanan' },
    { id: 'year', label: isEn ? 'Yearly' : 'Tahunan' },
  ];

  const chartConfig = useMemo<ChartConfiguration>(
    () => ({
      type: 'line',
      data: {
        labels: series.labels,
        datasets: [
          {
            label: active?.name ?? (isEn ? 'Expense' : 'Pengeluaran'),
            data: series.expense,
            borderColor: active?.color ?? EXPENSE_COLOR,
            backgroundColor: active?.color ?? EXPENSE_COLOR,
            tension: 0.3,
            pointRadius: 3,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => formatIDR(Number(ctx.parsed?.y ?? 0)) } },
        },
        scales: {
          x: { ticks: { color: MUTED_COLOR, font: CHART_FONT } },
          y: {
            beginAtZero: true,
            ticks: { color: MUTED_COLOR, font: CHART_FONT, callback: (value) => formatIDR(Number(value)) },
          },
        },
      },
    }),
    [active, isEn, series],
  );

  return (
    <section className="card">
      <header className="card-head">
        <h2>{isEn ? 'Trend by Category' : 'Tren per Kategori'}</h2>
        <div className="seg">
          {views.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`seg-btn${view === item.id ? ' seg-active' : ''}`}
              onClick={() => {
                setView(item.id);
                savePrefs({ trendView: item.id });
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <div className="filter-row">
        <select
          className="input"
          aria-label={isEn ? 'Trend category' : 'Kategori tren'}
          title={isEn ? 'Select Trend Category' : 'Pilih Kategori Tren'}
          id="select-trend-cat"
          value={activeCategoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          {trendCategories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <span className="muted small">
          {isEn ? `Visible total ${formatIDR(total)}` : `Total terlihat ${formatIDR(total)}`}
        </span>
      </div>

      {expenses.length === 0 ? (
        <p className="muted">
          {isEn ? 'No expenses in this category yet.' : 'Belum ada pengeluaran pada kategori ini.'}
        </p>
      ) : (
        <div className="chart-box chart-box-bar">
          <ChartCanvas config={chartConfig} />
        </div>
      )}
    </section>
  );
}
