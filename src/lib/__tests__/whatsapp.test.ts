import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppUrl,
  normalizeWaPhone,
  parseIndonesianAmount,
  parseWhatsAppMessage,
} from '../whatsapp';

describe('whatsapp parser & link', () => {
  it('mengurai nominal bahasa Indonesia (rb, k, jt, titik)', () => {
    expect(parseIndonesianAmount('15rb')).toBe(15_000);
    expect(parseIndonesianAmount('25k')).toBe(25_000);
    expect(parseIndonesianAmount('1,5jt')).toBe(1_500_000);
    expect(parseIndonesianAmount('20.000')).toBe(20_000);
  });

  it('mengurai pesan pengeluaran dan mendeteksi kategori otomatis', () => {
    const parsed = parseWhatsAppMessage('keluar 15rb makan siang', undefined, '2026-12-29');
    expect(parsed).not.toBeNull();
    expect(parsed?.kind).toBe('expense');
    expect(parsed?.amount).toBe(15_000);
    expect(parsed?.categoryId).toBe('makan');
    expect(parsed?.date).toBe('2026-12-29');
  });

  it('mengurai pesan pemasukan dengan benar', () => {
    const parsed = parseWhatsAppMessage('masuk 200rb uang saku', undefined, '2026-12-29');
    expect(parsed?.kind).toBe('income');
    expect(parsed?.amount).toBe(200_000);
  });

  it('mengembalikan null jika tidak ada nominal', () => {
    expect(parseWhatsAppMessage('halo dunia')).toBeNull();
  });

  it('menormalisasi nomor WA Indonesia ke format 62 dan membuat URL wa.me', () => {
    expect(normalizeWaPhone('0812-3456-7890')).toBe('6281234567890');
    expect(buildWhatsAppUrl('08123456789', 'tes')).toBe('https://wa.me/628123456789?text=tes');
  });
});
