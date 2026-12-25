import { useState } from 'react';
import type { AppState, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import { expenseLast7Days } from '../../lib/derive';
import { buildAlerts } from '../../lib/alerts';
import { buildInsights } from '../../lib/insights';
import { challenge } from '../../lib/challenge';
import { formatIDR, roundTo500 } from '../../lib/money';
import { loadPrefs, savePrefs } from '../../lib/prefs';
import { END_SAVINGS_WALLET_ID } from '../../lib/state';
import { EngineStatusBadge } from '../EngineStatusBadge';
import '../../styles/beranda-modern.css';

export interface BerandaViewProps {
  state: AppState;
  derived: DerivedState;
  lang: Language;
  onQuickExpense: () => void;
  onQuickIncome: () => void;
  onChangePeriod: () => void;
}

export function BerandaView({
  state,
  derived,
  lang,
  onQuickExpense,
  onQuickIncome,
  onChangePeriod,
}: BerandaViewProps) {
  const isEn = lang === 'en';
  const [asetVisible, setAsetVisible] = useState<boolean>(() => loadPrefs().asetVisible ?? true);
  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([]);

  const week = expenseLast7Days(state);
  const alerts = buildAlerts(state, derived, lang).filter((a) => !dismissedAlerts.includes(a.id));
  const insights = buildInsights(state, derived, lang);
  const challengeData = challenge(state, derived);

  const rawDailyBudget =
    derived.daily > 0
      ? derived.daily
      : state.allowance > 0
        ? state.mode === 'week'
          ? state.allowance / 7
          : state.allowance / 30
        : 0;
  const dailyBudget = roundTo500(rawDailyBudget);
  const spentToday = week.today.total;
  const dailyPct = dailyBudget > 0 ? Math.min(100, Math.round((spentToday / dailyBudget) * 100)) : 0;
  const statusTone = dailyPct >= 100 ? 'danger' : dailyPct >= 80 ? 'warn' : 'ok';
  const statusLabel =
    statusTone === 'danger'
      ? isEn
        ? 'Over limit'
        : 'Melebihi batas'
      : statusTone === 'warn'
        ? isEn
          ? 'Careful'
          : 'Waspada'
        : isEn
          ? 'On track'
          : 'Masih aman';

  const userWallets = state.wallets.filter((w) => w.id !== END_SAVINGS_WALLET_ID);
  const historyTotal = (state.endSavingsHistory ?? []).reduce((sum, h) => sum + (h.amount || 0), 0);
  const totalAssets = state.wallets.reduce((sum, w) => sum + w.balance, 0) + historyTotal;
  const maxDaySpend = Math.max(1, ...week.days.map((d) => d.total));

  const activeCategories = state.categories.filter((c) => !c.off && (c.ratio > 0 || (derived.spentByCategory[c.id] ?? 0) > 0));

  function toggleAssetsVisibility() {
    const next = !asetVisible;
    setAsetVisible(next);
    savePrefs({ asetVisible: next });
  }

  return (
    <section className="bento-wrap" aria-label={isEn ? 'Modern Home Overview' : 'Ringkasan Beranda Modern'}>
      <header className="bento-hero">
        <div className="bento-hero-left">
          <div className="bento-hero-eyebrow">
            <span>{derived.modeLabel}</span>
            <EngineStatusBadge />
          </div>
          <h2 className="bento-hero-title">
            {isEn ? 'Financial Snapshot' : 'Ringkasan Uang Jajan'}
          </h2>
          <p className="bento-hero-sub">
            {isEn
              ? 'Check your daily safe limit, total assets, and weekly spending rhythm in seconds.'
              : 'Cek jatah belanja aman hari ini, total aset dompet, dan ritme jajan 7 hari terakhir.'}
          </p>
        </div>
        <div className="bento-hero-actions">
          <button type="button" className="btn btn-sm btn-quick-expense" onClick={onQuickExpense}>
            {isEn ? '+ Expense' : '+ Pengeluaran'}
          </button>
          <button type="button" className="btn btn-sm btn-primary btn-quick-income" onClick={onQuickIncome}>
            {isEn ? '+ Income' : '+ Pemasukan'}
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onChangePeriod}>
            {isEn ? 'Change Period' : 'Ganti Periode'}
          </button>
        </div>
      </header>

      {alerts.length > 0 && (
        <div className="bento-alerts" role="region" aria-label={isEn ? 'Budget alerts' : 'Peringatan anggaran'}>
          {alerts.map((alert) => (
            <div key={alert.id} className={`bento-alert bento-alert-${alert.tone}`}>
              <span>{alert.text}</span>
              <button
                type="button"
                className="bento-icon-btn"
                aria-label={isEn ? 'Dismiss alert' : 'Tutup peringatan'}
                onClick={() => setDismissedAlerts((prev) => [...prev, alert.id])}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="bento-grid-2">
        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? "Today's Safe Limit" : 'Jatah Belanja Hari Ini'}</p>
            <span className={`bento-pill bento-pill-${statusTone}`}>
              {statusLabel} ({dailyPct}%)
            </span>
          </div>
          <p className="bento-kpi">{formatIDR(Math.max(0, dailyBudget - spentToday))}</p>
          <div className="bento-progress" aria-hidden="true">
            <div
              className="bento-progress-fill"
              style={{
                width: `${dailyPct}%`,
                background:
                  statusTone === 'danger'
                    ? '#ef4444'
                    : statusTone === 'warn'
                      ? '#f59e0b'
                      : 'var(--accent)',
              }}
            />
          </div>
          <div className="bento-meta-row">
            <span>
              {isEn ? 'Spent today:' : 'Terpakai:'} <strong>{formatIDR(spentToday)}</strong>
            </span>
            <span>
              {isEn ? 'Limit:' : 'Batas:'} <strong>{formatIDR(dailyBudget)}</strong>
            </span>
          </div>
        </article>

        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Total Assets' : 'Total Aset'}</p>
            <button
              type="button"
              className="bento-icon-btn"
              onClick={toggleAssetsVisibility}
              aria-label={asetVisible ? (isEn ? 'Hide balance' : 'Sembunyikan saldo') : isEn ? 'Show balance' : 'Tampilkan saldo'}
              title={asetVisible ? (isEn ? 'Hide balance' : 'Sembunyikan saldo') : isEn ? 'Show balance' : 'Tampilkan saldo'}
            >
              {asetVisible ? '👁' : '•'}
            </button>
          </div>
          <p className="bento-kpi">{asetVisible ? formatIDR(totalAssets) : 'Rp ••••••'}</p>
          <div className="bento-meta-row">
            <span>
              {isEn
                ? `${userWallets.length} active wallet${userWallets.length === 1 ? '' : 's'}`
                : `Dari ${userWallets.length} kantong aktif`}
            </span>
            <span>
              {isEn ? 'Safe/day:' : 'Saran/hari:'} <strong>{formatIDR(derived.safeToSpend)}</strong>
            </span>
          </div>
        </article>
      </div>

      <div className="bento-grid-2">
        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Last 7 Days' : '7 Hari Terakhir'}</p>
            <strong>{formatIDR(week.total7)}</strong>
          </div>
          <div className="bento-bars" role="img" aria-label={isEn ? 'Weekly spending bar chart' : 'Grafik batang pengeluaran 7 hari'}>
            {week.days.map((day, idx) => {
              const heightPct = day.total > 0 ? Math.max(8, Math.round((day.total / maxDaySpend) * 100)) : 4;
              const isToday = idx === week.days.length - 1;
              return (
                <div key={day.iso} className="bento-bar-col" title={`${day.iso}: ${formatIDR(day.total)}`}>
                  <div className="bento-bar-track">
                    <div
                      className={`bento-bar-fill${isToday ? ' is-today' : ''}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="bento-bar-label">{day.label}</span>
                </div>
              );
            })}
          </div>
        </article>

        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">
              {challengeData
                ? isEn
                  ? 'Savings Challenge (80%)'
                  : 'Tantangan Hemat (80%)'
                : isEn
                  ? 'Smart Insights'
                  : 'Saran Otomatis'}
            </p>
            {challengeData && (
              <span className={`bento-pill bento-pill-${challengeData.passed ? 'ok' : 'danger'}`}>
                {challengeData.progressPct}%
              </span>
            )}
          </div>
          {challengeData ? (
            <>
              <div className="bento-progress">
                <div
                  className="bento-progress-fill"
                  style={{
                    width: `${challengeData.progressPct}%`,
                    background: challengeData.passed ? 'var(--accent)' : '#ef4444',
                  }}
                />
              </div>
              <div className="bento-meta-row">
                <span>
                  {isEn ? 'Target:' : 'Target:'} <strong>{formatIDR(challengeData.target)}</strong>
                </span>
                <span>
                  {isEn ? 'Streak:' : 'Streak:'} <strong>{challengeData.streak}</strong>
                </span>
              </div>
            </>
          ) : null}
          {insights[0] ? (
            <p className="muted small" style={{ margin: 0, lineHeight: 1.5 }}>
              {insights[0].text}
            </p>
          ) : (
            <p className="muted small" style={{ margin: 0 }}>
              {isEn ? 'Log expenses to unlock personalized tips.' : 'Catat transaksi untuk membuka saran otomatis.'}
            </p>
          )}
        </article>
      </div>

      {activeCategories.length > 0 && (
        <article className="bento-card">
          <div className="bento-card-head">
            <p className="bento-label">{isEn ? 'Category Allocations' : 'Ringkasan Alokasi Kategori'}</p>
            <span className="muted small">
              {formatIDR(derived.spentInPeriod)} / {formatIDR(state.allowance)}
            </span>
          </div>
          <div className="bento-alloc-list">
            {activeCategories.map((cat) => {
              const allocated = derived.allocationByCategory[cat.id] ?? 0;
              const spent = derived.spentByCategory[cat.id] ?? 0;
              const pct = allocated > 0 ? Math.min(100, Math.round((spent / allocated) * 100)) : 0;
              const over = allocated > 0 && spent > allocated;
              return (
                <div key={cat.id} className="bento-alloc-item">
                  <div className="bento-alloc-top">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      <span className="bento-dot" style={{ background: cat.color }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cat.name}</span>
                    </span>
                    <span style={{ color: over ? '#ef4444' : 'var(--muted)', fontSize: 12 }}>{pct}%</span>
                  </div>
                  <div className="bento-progress" style={{ height: 6 }}>
                    <div
                      className="bento-progress-fill"
                      style={{ width: `${pct}%`, background: over ? '#ef4444' : cat.color }}
                    />
                  </div>
                  <div className="bento-meta-row" style={{ fontSize: 11.5 }}>
                    <span>{formatIDR(spent)}</span>
                    <span>{formatIDR(allocated)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      )}
    </section>
  );
}
