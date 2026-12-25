import { useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import type { AppState, ChartType, Language, ViewGranularity } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import { buildCashflow } from '../../lib/derive';
import { CHART_FONT, EXPENSE_COLOR, INCOME_COLOR, MUTED_COLOR } from '../../lib/chartSetup';
import { loadPrefs, savePrefs } from '../../lib/prefs';
import { formatIDR } from '../../lib/money';
import { ChartCanvas } from './ui/ChartCanvas';

export function CashflowChart({
  state,
  derived,
  lang = 'id',
}: {
  state: AppState;
  derived: DerivedState;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const [view, setView] = useState<ViewGranularity>(() => loadPrefs().view || 'month');
  const [chartType, setChartType] = useState<ChartType>(() => loadPrefs().chartType || 'bar');

  const series = useMemo(
    () => buildCashflow(derived.allIncomes, state.expenses, view),
    [derived.allIncomes, state.expenses, view],
  );
  const totalIn = series.income.reduce((sum, v) => sum + v, 0);
  const totalOut = series.expense.reduce((sum, v) => sum + v, 0);
  const empty = series.labels.length === 0;

  const chartConfig = useMemo<ChartConfiguration | null>(() => {
    if (empty || chartType === 'category') return null;
    if (chartType === 'donut') {
      return {
        type: 'doughnut',
        data: {
          labels: [isEn ? 'Income' : 'Pemasukan', isEn ? 'Expense' : 'Pengeluaran'],
          datasets: [{ data: [totalIn, totalOut], backgroundColor: [INCOME_COLOR, EXPENSE_COLOR], borderWidth: 0 }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: MUTED_COLOR, font: CHART_FONT } },
            tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${formatIDR(Number(ctx.parsed))}` } },
          },
        },
      };
    }
    return {
      type: chartType === 'line' ? 'line' : 'bar',
      data: {
        labels: series.labels,
        datasets: [
          {
            label: isEn ? 'Income' : 'Pemasukan',
            data: series.income,
            backgroundColor: INCOME_COLOR,
            borderColor: INCOME_COLOR,
            tension: 0.3,
            borderRadius: 4,
          },
          {
            label: isEn ? 'Expense' : 'Pengeluaran',
            data: series.expense,
            backgroundColor: EXPENSE_COLOR,
            borderColor: EXPENSE_COLOR,
            tension: 0.3,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: MUTED_COLOR, font: CHART_FONT } },
          tooltip: {
            callbacks: { label: (ctx) => `${ctx.dataset.label}: ${formatIDR(Number(ctx.parsed.y))}` },
          },
        },
        scales: {
          x: { ticks: { color: MUTED_COLOR, font: CHART_FONT } },
          y: {
            ticks: {
              color: MUTED_COLOR,
              font: CHART_FONT,
              callback: (v) => {
                const n = Number(v);
                return n >= 1_000_000 ? `${n / 1_000_000} jt` : n >= 1_000 ? `${n / 1_000} rb` : n;
              },
            },
          },
        },
      },
    };
  }, [chartType, empty, isEn, series, totalIn, totalOut]);

  return (
    <section
      className="card cashflow-chart-card"
      role="region"
      aria-label={isEn ? 'Cashflow Analytics' : 'Grafik Arus Kas'}
    >
      <header
        className="card-head"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
      >
        <div>
          <h2>{isEn ? 'Cashflow' : 'Arus Kas'}</h2>
          <span className="muted small">
            {isEn ? 'Inflow vs Outflow comparison' : 'Perbandingan pemasukan & pengeluaran'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <select
            className="input select-cf-view"
            style={{ width: 'auto' }}
            value={view}
            onChange={(e) => {
              const next = e.target.value as ViewGranularity;
              setView(next);
              savePrefs({ view: next });
            }}
          >
            <option value="day">{isEn ? 'Daily' : 'Harian'}</option>
            <option value="week">{isEn ? 'Weekly' : 'Mingguan'}</option>
            <option value="month">{isEn ? 'Monthly' : 'Bulanan'}</option>
            <option value="year">{isEn ? 'Yearly' : 'Tahunan'}</option>
          </select>
          <select
            className="input select-cf-type"
            style={{ width: 'auto' }}
            value={chartType}
            onChange={(e) => {
              const next = e.target.value as ChartType;
              setChartType(next);
              savePrefs({ chartType: next });
            }}
          >
            <option value="bar">{isEn ? 'Bar' : 'Batang'}</option>
            <option value="line">{isEn ? 'Line' : 'Garis'}</option>
            <option value="donut">{isEn ? 'Donut' : 'Donat'}</option>
            <option value="category">{isEn ? 'Category' : 'Kategori'}</option>
          </select>
        </div>
      </header>

      <div style={{ display: 'flex', gap: 16, margin: '12px 0', fontSize: 13 }}>
        <span style={{ color: INCOME_COLOR, fontWeight: 600 }}>
          {isEn ? 'Income: ' : 'Masuk: '} +{formatIDR(totalIn)}
        </span>
        <span style={{ color: EXPENSE_COLOR, fontWeight: 600 }}>
          {isEn ? 'Expense: ' : 'Keluar: '} −{formatIDR(totalOut)}
        </span>
        <span className="muted">
          {isEn ? 'Net: ' : 'Bersih: '} {formatIDR(totalIn - totalOut)}
        </span>
      </div>

      {empty ? (
        <p className="muted" style={{ textAlign: 'center', padding: '32px 0' }}>
          {isEn ? 'No cashflow data in this view.' : 'Belum ada data transaksi pada tampilan ini.'}
        </p>
      ) : chartType === 'category' ? (
        <div className="cf-category-table" style={{ marginTop: 10 }}>
          {state.categories.map((c) => {
            const val = series.categoryTotals[c.id] ?? 0;
            if (val <= 0) return null;
            return (
              <div
                key={c.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '6px 0',
                  borderBottom: '1px solid var(--border-subtle)',
                  fontSize: 13,
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 999, background: c.color }} />
                  {c.name}
                </span>
                <strong>{formatIDR(val)}</strong>
              </div>
            );
          })}
        </div>
      ) : (
        chartConfig && (
          <div className="chart-canvas-wrap" style={{ position: 'relative', height: 260, marginTop: 12 }}>
            <ChartCanvas config={chartConfig} className="canvas-cashflow" />
          </div>
        )
      )}
    </section>
  );
}
