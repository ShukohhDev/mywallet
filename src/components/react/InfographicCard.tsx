import { useMemo, useState } from 'react';
import type { AppState, ColorTheme, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import type { NotifyFn } from '../../types/ui';
import { healthScore } from '../../lib/health';
import { formatIDR } from '../../lib/money';
import { END_SAVINGS_WALLET_ID } from '../../lib/state';

const THEME_PALETTES: Record<ColorTheme, { bg: string; card: string; accent: string; soft: string; text: string; muted: string }> = {
  mywallet: { bg: '#0E6B42', card: '#FFFFFF', accent: '#0E6B42', soft: '#EBF5EE', text: '#0D2116', muted: '#496354' },
  amber: { bg: '#B45309', card: '#FFFFFF', accent: '#B45309', soft: '#FEF7E6', text: '#1F160A', muted: '#6E5A3E' },
  sapphire: { bg: '#1D4ED8', card: '#FFFFFF', accent: '#1D4ED8', soft: '#EFF6FF', text: '#0F172A', muted: '#475569' },
  emerald: { bg: '#0F766E', card: '#FFFFFF', accent: '#0F766E', soft: '#F0FDFA', text: '#0F172A', muted: '#475569' },
  sage: { bg: '#15803D', card: '#FFFFFF', accent: '#15803D', soft: '#F5F7F2', text: '#1C1917', muted: '#78716C' },
  nordic: { bg: '#0F172A', card: '#FFFFFF', accent: '#0F172A', soft: '#F1F5F9', text: '#0F172A', muted: '#475569' },
};

export function InfographicCard({
  user,
  state,
  derived,
  notify,
  lang = 'id',
}: {
  user: string;
  state: AppState;
  derived: DerivedState;
  notify?: NotifyFn;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const [downloading, setDownloading] = useState(false);

  const colorTheme = state.colorTheme ?? 'mywallet';
  const palette = THEME_PALETTES[colorTheme] ?? THEME_PALETTES.mywallet;
  const isDark = state.theme === 'dark';

  const summary = useMemo(() => {
    const totalIncome = state.incomes.reduce((s, i) => s + i.amount, 0);
    const totalExpense = state.expenses.reduce((s, e) => s + e.amount, 0);
    const historyTotal = (state.endSavingsHistory ?? []).reduce((s, h) => s + h.amount, 0);
    const totalAssets =
      state.wallets
        .filter((w) => w.id !== END_SAVINGS_WALLET_ID)
        .reduce((s, w) => s + w.balance, 0) +
      state.endSavings +
      historyTotal;
    const scoreData = healthScore(state, derived, new Date(), lang);
    const score = scoreData.score;
    const grade = scoreData.grade;

    const byCat = new Map<string, number>();
    for (const exp of state.expenses) {
      byCat.set(exp.categoryId, (byCat.get(exp.categoryId) ?? 0) + exp.amount);
    }
    let topCategory = isEn ? 'No data yet' : 'Belum ada data';
    let topAmount = 0;
    for (const [id, amt] of byCat.entries()) {
      if (amt > topAmount) {
        topAmount = amt;
        topCategory = state.categories.find((c) => c.id === id)?.name ?? id;
      }
    }

    return {
      totalIncome,
      totalExpense,
      totalSavings: state.endSavings + historyTotal,
      totalAssets,
      totalActivities: state.activity.length,
      totalTransactions: state.expenses.length + state.incomes.length,
      score,
      grade,
      topCategory,
      topAmount,
    };
  }, [derived, isEn, lang, state]);

  async function downloadPng() {
    setDownloading(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable');

      const bgMain = isDark ? '#0B120E' : palette.soft;
      const cardFill = isDark ? '#14201A' : '#FFFFFF';
      const ink = isDark ? '#F2FBF5' : palette.text;
      const muted = isDark ? '#9BB0A3' : palette.muted;
      const accent = isDark ? '#4ADE80' : palette.accent;

      ctx.fillStyle = bgMain;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Header band
      ctx.fillStyle = palette.bg;
      ctx.beginPath();
      ctx.roundRect(60, 60, 960, 240, 32);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 54px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('My Wallet', 110, 152);
      ctx.font = '500 28px "Inter", sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillText(
        isEn ? `Financial Infographic · @${user}` : `Infografis Keuangan · @${user}`,
        110,
        204,
      );
      ctx.font = '500 22px "Inter", sans-serif';
      ctx.fillText(new Date().toLocaleDateString(isEn ? 'en-US' : 'id-ID', { dateStyle: 'long' }), 110, 250);

      // Health score pill
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.roundRect(780, 108, 195, 144, 24);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 64px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(summary.score), 877, 185);
      ctx.font = '600 22px "Inter", sans-serif';
      ctx.fillText(summary.grade, 877, 224);
      ctx.textAlign = 'left';

      // Metric cards (2x2)
      const metrics = [
        { label: isEn ? 'Total Income' : 'Total Pemasukan', value: formatIDR(summary.totalIncome) },
        { label: isEn ? 'Total Expenses' : 'Total Pengeluaran', value: formatIDR(summary.totalExpense) },
        { label: isEn ? 'Saved & Leftover' : 'Total Tabungan', value: formatIDR(summary.totalSavings) },
        { label: isEn ? 'Total Assets' : 'Total Aset', value: formatIDR(summary.totalAssets) },
      ];
      metrics.forEach((m, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 60 + col * 495;
        const y = 340 + row * 220;
        ctx.fillStyle = cardFill;
        ctx.beginPath();
        ctx.roundRect(x, y, 465, 185, 28);
        ctx.fill();

        ctx.fillStyle = muted;
        ctx.font = '600 24px "Inter", sans-serif';
        ctx.fillText(m.label, x + 36, y + 66);

        ctx.fillStyle = ink;
        ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(m.value, x + 36, y + 132);
      });

      // Highlight card
      ctx.fillStyle = cardFill;
      ctx.beginPath();
      ctx.roundRect(60, 790, 960, 290, 28);
      ctx.fill();

      ctx.fillStyle = accent;
      ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(isEn ? 'Activity Highlights' : 'Sorotan Aktivitas', 100, 858);

      ctx.fillStyle = ink;
      ctx.font = '500 30px "Inter", sans-serif';
      ctx.fillText(
        isEn
          ? `Top Spending: ${summary.topCategory} (${formatIDR(summary.topAmount)})`
          : `Pengeluaran Terbesar: ${summary.topCategory} (${formatIDR(summary.topAmount)})`,
        100,
        926,
      );
      ctx.fillText(
        isEn
          ? `Total Transactions: ${summary.totalTransactions} entries`
          : `Total Transaksi Tercatat: ${summary.totalTransactions} catatan`,
        100,
        984,
      );
      ctx.fillText(
        isEn
          ? `Account Activities: ${summary.totalActivities} logs`
          : `Total Aktivitas Akun: ${summary.totalActivities} aktivitas`,
        100,
        1040,
      );

      // Footer
      ctx.fillStyle = muted;
      ctx.font = '500 24px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('mywallet.shukohdev.web.id', 540, 1265);

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `my-wallet-infografis-${new Date().toISOString().slice(0, 10)}.png`;
      a.click();
      notify?.(isEn ? 'Infographic downloaded (.png)!' : 'Infografis berhasil diunduh (.png)!');
    } catch {
      notify?.(isEn ? 'Could not export PNG on this browser.' : 'Gagal membuat gambar PNG di browser ini.', {
        error: true,
      });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section
      className="card infographic-card"
      aria-label={isEn ? 'Account Infographic Summary' : 'Infografis Rangkuman Akun'}
    >
      <header className="card-head">
        <div>
          <h2>{isEn ? 'Account Infographic' : 'Infografis Rangkuman'}</h2>
          <p className="muted small" style={{ margin: '4px 0 0' }}>
            {isEn
              ? 'Styled automatically from your active theme and financial health score.'
              : 'Didesain otomatis mengikuti tema warna akun dan skor kesehatan keuanganmu.'}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-download-infographic"
          disabled={downloading}
          onClick={() => void downloadPng()}
        >
          {downloading
            ? isEn ? 'Generating…' : 'Membuat…'
            : isEn ? 'Download PNG' : 'Unduh PNG'}
        </button>
      </header>

      <div className="infographic-preview">
        <div className="infographic-hero">
          <div>
            <strong>My Wallet</strong>
            <span className="infographic-user">@{user}</span>
          </div>
          <div className="infographic-score-box">
            <strong>{summary.score}</strong>
            <span>{summary.grade}</span>
          </div>
        </div>

        <div className="infographic-grid">
          <div className="infographic-stat">
            <span>{isEn ? 'Income' : 'Pemasukan'}</span>
            <strong>{formatIDR(summary.totalIncome)}</strong>
          </div>
          <div className="infographic-stat">
            <span>{isEn ? 'Expenses' : 'Pengeluaran'}</span>
            <strong>{formatIDR(summary.totalExpense)}</strong>
          </div>
          <div className="infographic-stat">
            <span>{isEn ? 'Savings' : 'Tabungan'}</span>
            <strong>{formatIDR(summary.totalSavings)}</strong>
          </div>
          <div className="infographic-stat">
            <span>{isEn ? 'Assets' : 'Total Aset'}</span>
            <strong>{formatIDR(summary.totalAssets)}</strong>
          </div>
        </div>

        <div className="infographic-footer-meta">
          <span>
            {isEn ? 'Top:' : 'Terbesar:'} <strong>{summary.topCategory}</strong>
          </span>
          <span>
            {summary.totalTransactions} {isEn ? 'transactions' : 'transaksi'} · {summary.totalActivities}{' '}
            {isEn ? 'logs' : 'aktivitas'}
          </span>
        </div>
      </div>
    </section>
  );
}
