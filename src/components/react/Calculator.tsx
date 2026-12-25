import { useState } from 'react';
import type { Language } from '../../types/finance';
import { reversePlan } from '../../lib/reverse';
import { formatIDR } from '../../lib/money';
import { roundTo500 } from '../../lib/allocation';
import { MoneyInput } from './ui/MoneyInput';

const KEYS = [
  ['C', '±', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', ',', '='],
];

export interface CalculatorProps {
  onUseNumber?: (value: number) => void;
  onClose?: () => void;
  lang?: Language;
}

export function Calculator({ onUseNumber, lang = 'id' }: CalculatorProps) {
  const isEn = lang === 'en';
  const [display, setDisplay] = useState('0');
  const [accumulator, setAccumulator] = useState<number | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [fresh, setFresh] = useState(true);
  const [mode, setMode] = useState<'standar' | 'terbalik'>('standar');
  const [revTarget, setRevTarget] = useState(0);
  const [revSaved, setRevSaved] = useState(0);
  const [revMonths, setRevMonths] = useState(12);

  function compute(a: number, b: number, op: string): number {
    if (op === '+') return a + b;
    if (op === '−') return a - b;
    if (op === '×') return a * b;
    if (op === '÷') return b === 0 ? NaN : a / b;
    return b;
  }

  function show(value: number): string {
    if (!Number.isFinite(value)) return isEn ? 'Cannot divide by zero' : 'Tidak bisa dibagi nol';
    const rounded = Math.round(value * 1e10) / 1e10;
    return String(rounded).replace('.', ',');
  }

  function press(key: string) {
    const current = Number(display.replace(',', '.')) || 0;

    if (key === 'C') {
      setDisplay('0');
      setAccumulator(null);
      setPending(null);
      setFresh(true);
      return;
    }
    if (key === '±') {
      setDisplay(display.startsWith('-') ? display.slice(1) : display === '0' ? display : `-${display}`);
      return;
    }
    if (key === '%') {
      setDisplay(show(current / 100));
      setFresh(true);
      return;
    }
    if (key === ',') {
      if (fresh) {
        setDisplay('0,');
        setFresh(false);
      } else if (!display.includes(',')) {
        setDisplay(`${display},`);
      }
      return;
    }
    if (['+', '−', '×', '÷'].includes(key)) {
      let value = current;
      if (pending !== null && accumulator !== null && !fresh) {
        value = compute(accumulator, current, pending);
        setDisplay(show(value));
      }
      setAccumulator(value);
      setPending(key);
      setFresh(true);
      return;
    }
    if (key === '=') {
      if (pending !== null && accumulator !== null) {
        const value = compute(accumulator, current, pending);
        setDisplay(show(value));
        setAccumulator(null);
        setPending(null);
        setFresh(true);
      }
      return;
    }

    setDisplay(
      fresh || display === '0' || display.includes('bagi') || display.includes('divide')
        ? key
        : `${display}${key}`,
    );
    setFresh(false);
  }

  const current = Number(display.replace(',', '.')) || 0;
  const reverse = reversePlan({ target: revTarget, saved: revSaved, months: revMonths });

  return (
    <section className="calc" role="region" aria-label={isEn ? 'Quick calculator' : 'Kalkulator cepat'}>
      <div className="calc-head">
        <span className="calc-title">{isEn ? 'Quick Calculator' : 'Kalkulator'}</span>
        {onUseNumber !== undefined && mode === 'standar' && (
          <button
            type="button"
            className="btn btn-sm btn-ghost btn-use-number"
            disabled={current <= 0}
            onClick={() => onUseNumber(current)}
          >
            {isEn ? 'Use number' : 'Pakai angka'}
          </button>
        )}
      </div>

      <div className="calc-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'standar'}
          className={`btn btn-ghost btn-sm btn-tab-standar${mode === 'standar' ? ' btn-active' : ''}`}
          onClick={() => setMode('standar')}
        >
          {isEn ? 'Standard' : 'Standar'}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'terbalik'}
          className={`btn btn-ghost btn-sm btn-tab-terbalik${mode === 'terbalik' ? ' btn-active' : ''}`}
          onClick={() => setMode('terbalik')}
        >
          {isEn ? 'Reverse' : 'Terbalik'}
        </button>
      </div>

      {mode === 'terbalik' ? (
        <div className="reverse">
          <p className="muted small">
            {isEn
              ? 'Have a savings target and wondering how much to set aside per month? Calculate it automatically here!'
              : 'Punya target tapi bingung harus nyisihin berapa per bulan? Hitung otomatis di sini yuk!'}
          </p>
          <div className="field">
            <label htmlFor="rev-target">{isEn ? 'Target (Rp)' : 'Target (Rp)'}</label>
            <MoneyInput id="rev-target" className="input-rev-target" value={revTarget} onValueChange={setRevTarget} />
          </div>
          <div className="field">
            <label htmlFor="rev-saved">{isEn ? 'Already saved (Rp)' : 'Sudah punya (Rp)'}</label>
            <MoneyInput id="rev-saved" className="input-rev-saved" value={revSaved} onValueChange={setRevSaved} />
          </div>
          <div className="field">
            <label htmlFor="rev-months">{isEn ? 'Timeframe (months)' : 'Dalam waktu (bulan)'}</label>
            <input
              id="rev-months"
              className="input input-rev-months"
              type="number"
              min={1}
              max={600}
              value={revMonths}
              onChange={(e) => setRevMonths(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
          {reverse !== null && (
            <ul className="rec-list">
              {reverse.achieved ? (
                <li>
                  <span>Status</span>
                  <strong>{isEn ? 'Target already achieved' : 'Target sudah tercapai'}</strong>
                </li>
              ) : (
                <>
                  <li>
                    <span>{isEn ? 'Remaining needed' : 'Sisa yang dibutuhkan'}</span>
                    <strong>{formatIDR(reverse.gap)}</strong>
                  </li>
                  <li>
                    <span>{isEn ? 'Monthly deposit' : 'Setoran per bulan'}</span>
                    <strong>{formatIDR(reverse.perMonth)}</strong>
                  </li>
                  <li>
                    <span>{isEn ? 'Weekly deposit' : 'Setoran per minggu'}</span>
                    <strong>{formatIDR(reverse.perWeek)}</strong>
                  </li>
                  <li>
                    <span>{isEn ? 'Daily deposit' : 'Setoran per hari'}</span>
                    <strong>{formatIDR(roundTo500(reverse.perDay))}</strong>
                  </li>
                </>
              )}
            </ul>
          )}
        </div>
      ) : (
        <>
          <div className="calc-display" aria-live="polite">
            {display}
          </div>
          <div className="calc-keys">
            {KEYS.flat().map((key) => (
              <button
                key={key}
                type="button"
                className={`calc-key${['÷', '×', '−', '+', '='].includes(key) ? ' calc-op' : ''}${
                  key === 'C' ? ' calc-clear' : ''
                }`}
                data-key={key}
                onClick={() => press(key)}
              >
                {key}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
