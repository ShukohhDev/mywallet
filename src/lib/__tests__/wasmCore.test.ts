import { describe, expect, it } from 'vitest';
import { tsFallbackCore } from '../wasmCore';

describe('finance-core WASM bridge (TypeScript parity)', () => {
  it('membulatkan kelipatan 500 sama seperti Rust finance-core', () => {
    expect(tsFallbackCore.roundTo500(0)).toBe(0);
    expect(tsFallbackCore.roundTo500(-1000)).toBe(0);
    expect(tsFallbackCore.roundTo500(Number.NaN)).toBe(0);
    expect(tsFallbackCore.roundTo500(1240)).toBe(1000);
    expect(tsFallbackCore.roundTo500(1250)).toBe(1500);
    expect(tsFallbackCore.roundTo500(28500)).toBe(28500);
  });

  it('menghitung konversi tahunan dan bunga majemuk', () => {
    expect(tsFallbackCore.toYearly(1_000_000, 'month')).toBe(12_000_000);
    expect(tsFallbackCore.perMonth(12_000_000)).toBe(1_000_000);
    const projected = tsFallbackCore.compoundSavingsProjection(1_000_000, 200_000, 0.08, 12);
    expect(projected).toBeGreaterThan(3_400_000);
  });

  it('menghitung sweep bersih dengan kategori overspent dan tidak dikenal', () => {
    const summary = tsFallbackCore.calculateSweep(
      [
        { id: 'makan', name: 'Makan', ratio: 0.5, off: false },
        { id: 'transport', name: 'Transport', ratio: 0.5, off: false },
      ],
      [
        { categoryId: 'makan', amount: 60_000, date: '2026-12-02' },
        { categoryId: 'transport', amount: 10_000, date: '2026-12-03' },
        { categoryId: 'unknown', amount: 5_000, date: '2026-12-04' },
        { categoryId: 'makan', amount: 99_000, date: '2026-11-01' },
      ],
      100_000,
      '2026-12-01',
      '2026-12-07',
    );
    expect(summary.totalSurplus).toBe(40_000);
    expect(summary.totalOverspent).toBe(15_000);
    expect(summary.netSwept).toBe(25_000);
  });
});
