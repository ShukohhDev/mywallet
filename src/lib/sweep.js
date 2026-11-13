import { allocationFor, periodRange } from './allocation';
import { addDays } from './money';
import { syncEndSavingsWallet, END_SAVINGS_WALLET_ID } from './state';
function previousPeriod(mode, current) {
    if (mode === 'week')
        return periodRange('week', addDays(current.start, -1));
    return periodRange('month', new Date(current.start.getFullYear(), current.start.getMonth(), 0));
}
function spentBetween(state, fromISO, toISO) {
    const spent = {};
    for (const expense of state.expenses) {
        if (expense.date < fromISO || expense.date > toISO)
            continue;
        spent[expense.categoryId] = (spent[expense.categoryId] ?? 0) + expense.amount;
    }
    return spent;
}
export function calculateSweep(state, fromISO, toISO) {
    const spent = spentBetween(state, fromISO, toISO);
    let totalSurplus = 0;
    let totalOverspent = 0;
    const breakdown = [];
    for (const category of state.categories) {
        const allocated = allocationFor(state.allowance, category.id, state.categories);
        const actual = spent[category.id] ?? 0;
        const diff = allocated - actual;
        if (diff > 0) {
            totalSurplus += diff;
        }
        else if (diff < 0) {
            totalOverspent += Math.abs(diff);
        }
        breakdown.push({
            categoryId: category.id,
            categoryName: category.name,
            allocated,
            spent: actual,
            diff,
        });
    }
    const knownCatIds = new Set(state.categories.map((c) => c.id));
    for (const [catId, amount] of Object.entries(spent)) {
        if (!knownCatIds.has(catId)) {
            totalOverspent += amount;
            breakdown.push({
                categoryId: catId,
                categoryName: 'Lainnya',
                allocated: 0,
                spent: amount,
                diff: -amount,
            });
        }
    }
    const netSwept = Math.max(0, totalSurplus - totalOverspent);
    return {
        totalSurplus,
        totalOverspent,
        netSwept,
        breakdown,
    };
}
// Sisa uang jajan periode lalu dihitung dengan mengurangi kartu saku yang sisa
// dengan kartu saku yang melebihi batas (overspent). Hasil bersih positif disapu ke Tabungan akhir periode
// atau disetorkan ke dompet tujuan yang dipilih pengguna.
export function sweepTransition(state, period) {
    if (!state.mode)
        return state;
    const key = period.startISO;
    if (state.periodKey === key)
        return state;
    // inisialisasi (data lama/pertama kali): tandai periode tanpa menyapu sisa
    if (state.periodKey === '')
        return { ...state, periodKey: key };
    const prev = previousPeriod(state.mode, period);
    const { netSwept } = calculateSweep(state, prev.startISO, prev.endISO);
    const roundedSwept = Math.round(netSwept);
    const periodSaved = Math.max(0, roundedSwept + (state.endSavings || 0));

    let nextHistory = Array.isArray(state.endSavingsHistory) ? [...state.endSavingsHistory] : [];
    if (periodSaved > 0) {
        const startObj = prev.start;
        const endObj = prev.end;
        const periodLabel = state.mode === 'week'
            ? `Minggu ${startObj.getDate()} ${startObj.toLocaleDateString('id-ID', { month: 'short' })} - ${endObj.getDate()} ${endObj.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}`
            : `Bulan ${startObj.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`;

        const entryId = `esh-${prev.startISO}-${prev.endISO}`;
        nextHistory = nextHistory.filter((h) => h.id !== entryId);
        nextHistory.unshift({
            id: entryId,
            periodLabel,
            mode: state.mode,
            startDate: prev.startISO,
            endDate: prev.endISO,
            amount: periodSaved,
            date: prev.endISO,
        });
    }

    const nextWallets = syncEndSavingsWallet(state.wallets, 0, END_SAVINGS_WALLET_ID);
    return {
        ...state,
        periodKey: key,
        endSavings: 0,
        endSavingsHistory: nextHistory,
        wallets: nextWallets,
    };
}
