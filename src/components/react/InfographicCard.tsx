import { useMemo, useState } from 'react';
import type { AppState, ColorTheme, Language } from '../../types/finance';
import { expenseLast7Days, type DerivedState } from '../../lib/derive';
import type { NotifyFn } from '../../types/ui';
import { healthScore } from '../../lib/health';
import { formatIDR } from '../../lib/money';
import { END_SAVINGS_WALLET_ID } from '../../lib/state';

const THEME_PALETTES: Record<
  ColorTheme,
  { bg: string; accent: string; accentDark: string; soft: string; text: string; muted: string }
> = {
  mywallet: { bg: '#0E6B42', accent: '#0E6B42', accentDark: '#4ADE80', soft: '#EBF5EE', text: '#0D2116', muted: '#496354' },
  amber: { bg: '#B45309', accent: '#B45309', accentDark: '#FBBF24', soft: '#FEF7E6', text: '#1F160A', muted: '#6E5A3E' },
  sapphire: { bg: '#1D4ED8', accent: '#1D4ED8', accentDark: '#60A5FA', soft: '#EFF6FF', text: '#0F172A', muted: '#475569' },
  emerald: { bg: '#0F766E', accent: '#0F766E', accentDark: '#2DD4BF', soft: '#F0FDFA', text: '#0F172A', muted: '#475569' },
  sage: { bg: '#15803D', accent: '#15803D', accentDark: '#4ADE80', soft: '#F5F7F2', text: '#1C1917', muted: '#78716C' },
  nordic: { bg: '#0F172A', accent: '#0F172A', accentDark: '#38BDF8', soft: '#F1F5F9', text: '#0F172A', muted: '#475569' },
};

const FALLBACK_COLORS = ['#0E6B42', '#10B981', '#F59E0B', '#3B82F6', '#EC4899', '#8B5CF6'];

export function InfographicButton({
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
    const userWallets = state.wallets.filter((w) => w.id !== END_SAVINGS_WALLET_ID);
    const totalAssets =
      userWallets.reduce((s, w) => s + w.balance, 0) + state.endSavings + historyTotal;
    const scoreData = healthScore(state, derived, new Date(), lang);
    const week = expenseLast7Days(state);

    const byCat = new Map<string, number>();
    for (const exp of state.expenses) {
      byCat.set(exp.categoryId, (byCat.get(exp.categoryId) ?? 0) + exp.amount);
    }

    const categorySlices = [...byCat.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id, amount], idx) => {
        const cat = state.categories.find((c) => c.id === id);
        return {
          id,
          name: cat?.name ?? id,
          amount,
          color: cat?.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
          pct: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
        };
      });

    const cashMax = Math.max(1, totalIncome, totalExpense, state.endSavings + historyTotal);

    return {
      totalIncome,
      totalExpense,
      totalSavings: state.endSavings + historyTotal,
      totalAssets,
      cashMax,
      totalTransactions: state.expenses.length + state.incomes.length,
      walletCount: userWallets.length,
      score: scoreData.score,
      grade: scoreData.grade,
      categorySlices,
      days: week.days,
      maxDaySpend: Math.max(1, ...week.days.map((d) => d.total)),
      total7: week.total7,
    };
  }, [derived, lang, state]);

  async function downloadPng() {
    setDownloading(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable');

      const bgMain = isDark ? '#08110C' : palette.soft;
      const cardFill = isDark ? '#111E17' : '#FFFFFF';
      const ink = isDark ? '#F2FBF5' : palette.text;
      const muted = isDark ? '#9BB0A3' : palette.muted;
      const accent = isDark ? palette.accentDark : palette.accent;
      const trackBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';

      ctx.fillStyle = bgMain;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 1. Header Banner + Circular Health Gauge
      ctx.fillStyle = palette.bg;
      ctx.beginPath();
      ctx.roundRect(56, 56, 968, 250, 36);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 58px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('My Wallet', 106, 152);
      ctx.font = '500 28px "Inter", sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText(
        isEn ? `Financial Infographic · @${user}` : `Infografis Keuangan · @${user}`,
        106,
        204,
      );
      ctx.font = '500 22px "Inter", sans-serif';
      ctx.fillText(
        new Date().toLocaleDateString(isEn ? 'en-US' : 'id-ID', { dateStyle: 'long' }),
        106,
        252,
      );

      const gx = 890;
      const gy = 182;
      const gr = 74;
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FFD447';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(gx, gy, gr, -Math.PI / 2, -Math.PI / 2 + (Math.max(0, Math.min(100, summary.score)) / 100) * Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = 'bold 48px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(String(summary.score), gx, gy + 10);
      ctx.font = '600 18px "Inter", sans-serif';
      ctx.fillText(summary.grade, gx, gy + 38);
      ctx.textAlign = 'left';

      // 2. 2x2 Summary KPI Cards
      const metrics = [
        { label: isEn ? 'Total Income' : 'Total Pemasukan', value: formatIDR(summary.totalIncome) },
        { label: isEn ? 'Total Expenses' : 'Total Pengeluaran', value: formatIDR(summary.totalExpense) },
        { label: isEn ? 'Saved & Leftover' : 'Total Tabungan', value: formatIDR(summary.totalSavings) },
        { label: isEn ? 'Total Assets' : 'Total Aset', value: formatIDR(summary.totalAssets) },
      ];
      metrics.forEach((m, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 56 + col * 498;
        const y = 338 + row * 192;
        ctx.fillStyle = cardFill;
        ctx.beginPath();
        ctx.roundRect(x, y, 470, 164, 28);
        ctx.fill();

        ctx.fillStyle = muted;
        ctx.font = '600 22px "Inter", sans-serif';
        ctx.fillText(m.label, x + 32, y + 60);

        ctx.fillStyle = ink;
        ctx.font = 'bold 38px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(m.value, x + 32, y + 120);
      });

      // 3. Donut Chart Card (Expenses by Category)
      ctx.fillStyle = cardFill;
      ctx.beginPath();
      ctx.roundRect(56, 738, 968, 400, 32);
      ctx.fill();

      ctx.fillStyle = ink;
      ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(isEn ? 'Expense Breakdown (Donut)' : 'Diagram Lingkaran Pengeluaran', 98, 796);

      const cx = 250;
      const cy = 964;
      const dr = 112;
      if (summary.categorySlices.length > 0 && summary.totalExpense > 0) {
        let start = -Math.PI / 2;
        ctx.lineWidth = 46;
        summary.categorySlices.forEach((slice) => {
          const sweep = (slice.amount / summary.totalExpense) * Math.PI * 2;
          ctx.strokeStyle = slice.color;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.arc(cx, cy, dr, start, start + sweep);
          ctx.stroke();
          start += sweep;
        });
      } else {
        ctx.lineWidth = 46;
        ctx.strokeStyle = trackBg;
        ctx.beginPath();
        ctx.arc(cx, cy, dr, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(formatIDR(summary.totalExpense), cx, cy + 8);
      ctx.fillStyle = muted;
      ctx.font = '500 18px "Inter", sans-serif';
      ctx.fillText(isEn ? 'Total Spent' : 'Total Keluar', cx, cy + 34);
      ctx.textAlign = 'left';

      summary.categorySlices.forEach((slice, idx) => {
        const ly = 860 + idx * 46;
        ctx.fillStyle = slice.color;
        ctx.beginPath();
        ctx.arc(462, ly - 8, 11, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = ink;
        ctx.font = '600 22px "Inter", sans-serif';
        ctx.fillText(slice.name.slice(0, 22), 488, ly);

        ctx.fillStyle = muted;
        ctx.textAlign = 'right';
        ctx.font = '600 22px "Inter", sans-serif';
        ctx.fillText(`${slice.pct}% · ${formatIDR(slice.amount)}`, 978, ly);
        ctx.textAlign = 'left';
      });

      // 4. 7-Day Vertical Bar Chart
      ctx.fillStyle = cardFill;
      ctx.beginPath();
      ctx.roundRect(56, 1170, 968, 340, 32);
      ctx.fill();

      ctx.fillStyle = ink;
      ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(isEn ? 'Last 7 Days Spending (Bar)' : 'Diagram Batang 7 Hari Terakhir', 98, 1228);
      ctx.fillStyle = accent;
      ctx.textAlign = 'right';
      ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(formatIDR(summary.total7), 978, 1228);
      ctx.textAlign = 'left';

      const barBaseY = 1446;
      const maxBarH = 170;
      const gap = 36;
      const barW = (868 - gap * 6) / 7;
      summary.days.forEach((day, idx) => {
        const bx = 106 + idx * (barW + gap);
        const bh = day.total > 0 ? Math.max(14, (day.total / summary.maxDaySpend) * maxBarH) : 10;

        ctx.fillStyle = trackBg;
        ctx.beginPath();
        ctx.roundRect(bx, barBaseY - maxBarH, barW, maxBarH, 14);
        ctx.fill();

        ctx.fillStyle = idx === summary.days.length - 1 ? '#FFD447' : accent;
        ctx.beginPath();
        ctx.roundRect(bx, barBaseY - bh, barW, bh, 14);
        ctx.fill();

        ctx.fillStyle = muted;
        ctx.textAlign = 'center';
        ctx.font = '600 22px "Inter", sans-serif';
        ctx.fillText(day.label, bx + barW / 2, barBaseY + 34);
      });
      ctx.textAlign = 'left';

      // 5. Cashflow Comparison Horizontal Bars
      ctx.fillStyle = cardFill;
      ctx.beginPath();
      ctx.roundRect(56, 1542, 968, 260, 32);
      ctx.fill();

      ctx.fillStyle = ink;
      ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(isEn ? 'Cashflow Comparison' : 'Perbandingan Arus Kas', 98, 1598);

      const flows = [
        { label: isEn ? 'Income' : 'Pemasukan', val: summary.totalIncome, color: '#10B981' },
        { label: isEn ? 'Expense' : 'Pengeluaran', val: summary.totalExpense, color: '#EF4444' },
        { label: isEn ? 'Savings' : 'Tabungan', val: summary.totalSavings, color: accent },
      ];
      flows.forEach((f, idx) => {
        const fy = 1648 + idx * 52;
        ctx.fillStyle = ink;
        ctx.font = '600 21px "Inter", sans-serif';
        ctx.fillText(f.label, 98, fy);

        ctx.fillStyle = trackBg;
        ctx.beginPath();
        ctx.roundRect(260, fy - 20, 500, 24, 12);
        ctx.fill();

        const fw = f.val > 0 ? Math.max(16, (f.val / summary.cashMax) * 500) : 0;
        if (fw > 0) {
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.roundRect(260, fy - 20, fw, 24, 12);
          ctx.fill();
        }

        ctx.fillStyle = muted;
        ctx.textAlign = 'right';
        ctx.font = '600 21px "Inter", sans-serif';
        ctx.fillText(formatIDR(f.val), 978, fy);
        ctx.textAlign = 'left';
      });

      ctx.fillStyle = muted;
      ctx.font = '500 22px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `mywallet.shukohdev.web.id · ${summary.totalTransactions} transaksi · ${summary.walletCount} dompet`,
        540,
        1866,
      );

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `my-wallet-infografis-${new Date().toISOString().slice(0, 10)}.png`;
      a.click();
      notify?.(isEn ? 'Infographic downloaded (.png)!' : 'Infografis lengkap berhasil diunduh (.png)!');
    } catch {
      notify?.(isEn ? 'Could not export PNG on this browser.' : 'Gagal membuat gambar PNG di browser ini.', {
        error: true,
      });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm btn-download-infographic"
      disabled={downloading}
      onClick={() => void downloadPng()}
    >
      {downloading
        ? isEn ? 'Generating…' : 'Membuat…'
        : isEn ? 'Infographic' : 'Infografis'}
    </button>
  );
}
