import { useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import type { AppState, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import { CHART_FONT, MUTED_COLOR } from '../../lib/chartSetup';
import { formatIDR } from '../../lib/money';
import { roundTo500 } from '../../lib/allocation';
import { ChartCanvas } from './ui/ChartCanvas';

export function AllocationDonut({
  state,
  derived,
  lang = 'id',
}: {
  state: AppState;
  derived: DerivedState;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const [viewMode, setViewMode] = useState<'bar' | 'donut'>('bar');

  const rows = state.categories
    .map((category) => ({
      category,
      allocated: roundTo500(state.allowance * category.ratio),
      spent: derived.spentByCategory[category.id] ?? 0,
    }))
    .filter((row) => row.spent > 0 || row.allocated > 0);

  const spentRows = rows.filter((row) => row.spent > 0);
  const totalSpent = spentRows.reduce((sum, row) => sum + row.spent, 0);

  const chartConfig = useMemo<ChartConfiguration>(
    () => ({
      type: 'doughnut',
      data: {
        labels: spentRows.map((r) => r.category.name),
        datasets: [
          {
            data: spentRows.map((r) => r.spent),
            backgroundColor: spentRows.map((r) => r.category.color),
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { font: CHART_FONT, color: MUTED_COLOR } },
        },
      },
    }),
    [spentRows],
  );

  if (totalSpent <= 0) {
    return (
      <section
        className="card"
        aria-label={isEn ? 'Allocation versus actual spending' : 'Alokasi versus realisasi pengeluaran'}
      >
        <header className="card-head">
          <h2>{isEn ? 'Allocation vs Spending' : 'Alokasi vs Realisasi'}</h2>
        </header>
        <p className="muted">
          {isEn
            ? 'No expenses recorded in this period yet, chart is empty.'
            : 'Belum ada pengeluaran pada periode ini, jadi grafiknya masih kosong.'}
        </p>
      </section>
    );
  }

  const sortedRows = [...rows].sort((a, b) => b.spent - a.spent || b.allocated - a.allocated);

  return (
    <section
      className="card"
      aria-label={isEn ? 'Allocation versus actual spending' : 'Alokasi versus realisasi pengeluaran'}
    >
      <header
        className="card-head"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <div>
          <h2>{isEn ? 'Allocation vs Spending' : 'Alokasi vs Realisasi'}</h2>
          <span className="muted small">{isEn ? 'current period' : 'periode berjalan'}</span>
        </div>
        <div className="btn-row" style={{ margin: 0, display: 'flex', gap: 4 }}>
          <button
            type="button"
            className={`btn btn-ghost btn-sm btn-mode-bar${viewMode === 'bar' ? ' btn-active' : ''}`}
            onClick={() => setViewMode('bar')}
          >
            {isEn ? 'Bars' : 'Batang'}
          </button>
          <button
            type="button"
            className={`btn btn-ghost btn-sm btn-mode-donut${viewMode === 'donut' ? ' btn-active' : ''}`}
            onClick={() => setViewMode('donut')}
          >
            Donat
          </button>
        </div>
      </header>

      {viewMode === 'bar' ? (
        <div className="alloc-bars" style={{ marginTop: 14 }}>
          {sortedRows.map((row) => {
            const maxVal = Math.max(row.allocated, row.spent, 1);
            const spentPct = Math.min(100, (row.spent / maxVal) * 100);
            const allocPct = Math.min(100, (row.allocated / maxVal) * 100);

            return (
              <div key={row.category.id} className="alloc-bar-row" style={{ marginBottom: 12 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.85rem',
                    marginBottom: 4,
                  }}
                >
                  <span style={{ fontWeight: 600 }}>{row.category.name}</span>
                  <span>
                    <strong>{formatIDR(row.spent)}</strong>
                    <span className="muted small"> / {formatIDR(row.allocated)}</span>
                  </span>
                </div>
                <div
                  style={{
                    position: 'relative',
                    height: 10,
                    background: 'var(--bg-surface-soft, rgba(0,0,0,0.06))',
                    borderRadius: 999,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${allocPct}%`,
                      background: 'rgba(0,0,0,0.1)',
                      borderRadius: 999,
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${spentPct}%`,
                      background: row.category.color,
                      borderRadius: 999,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="chart-donut-wrap" style={{ position: 'relative', height: 220, marginTop: 14 }}>
          <ChartCanvas config={chartConfig} className="canvas-donut" />
        </div>
      )}
    </section>
  );
}
