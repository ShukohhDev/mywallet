import { useState } from 'react';
import type { Language } from '../../types/finance';
import { reversePlan } from '../../lib/reverse';
import { formatIDR } from '../../lib/money';
import { roundTo500 } from '../../lib/allocation';
import { MoneyInput } from './ui/MoneyInput';
import { CalcIcon, CloseIcon } from './icons';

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

export function Calculator({ onUseNumber, onClose, lang = 'id' }: CalculatorProps) {
  const isEn = lang === 'en';
  const [display, setDisplay] = useState('0');
  const [accumulator, setAccumulator] = useState<number | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [fresh, setFresh] = useState(true);
  const [mode, setMode] = useState<'standar' | 'terbalik'>('standar');
  const [revTarget, setRevTarget] = useState(0);
  const [revSaved, setRevSaved] = useState(0);
  const [revMonths, setRevMonths] = useState(12);

  const isError = display.includes('bagi') || display.includes('divide');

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
    const current = isError ? 0 : Number(display.replace(',', '.')) || 0;

    if (key === 'C') {
      setDisplay('0');
      setAccumulator(null);
      setPending(null);
      setFresh(true);
      return;
    }
    if (key === '±') {
      if (isError) return;
      setDisplay(display.startsWith('-') ? display.slice(1) : display === '0' ? display : `-${display}`);
      return;
    }
    if (key === '%') {
      if (isError) return;
      setDisplay(show(current / 100));
      setFresh(true);
      return;
    }
    if (key === ',') {
      if (fresh || isError) {
        setDisplay('0,');
        setFresh(false);
      } else if (!display.includes(',')) {
        setDisplay(`${display},`);
      }
      return;
    }
    if (['+', '−', '×', '÷'].includes(key)) {
      if (isError) {
        setAccumulator(0);
        setPending(key);
        setDisplay('0');
        setFresh(true);
        return;
      }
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

    setDisplay(fresh || display === '0' || isError ? key : `${display}${key}`);
    setFresh(false);
  }

  const current = isError ? 0 : Number(display.replace(',', '.')) || 0;
  const reverse = reversePlan({ target: revTarget, saved: revSaved, months: revMonths });
  const expression =
    accumulator !== null && pending !== null ? `${show(accumulator)} ${pending}` : '';

  return (
    <section className="calc" role="region" aria-label={isEn ? 'Quick calculator' : 'Kalkulator cepat'}>
      <div className="calc-head">
        <div className="calc-head-title">
          <span className="calc-head-icon" aria-hidden="true">
            <CalcIcon />
          </span>
          <span className="calc-title">{isEn ? 'Quick Calculator' : 'Kalkulator'}</span>
        </div>
        <div className="calc-head-actions">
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
          {onClose && (
            <button
              type="button"
              className="calc-close-btn"
              aria-label={isEn ? 'Close calculator' : 'Tutup kalkulator'}
              onClick={onClose}
            >
              <CloseIcon />
            </button>
          )}
        </div>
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
          <div className={`calc-display${isError ? ' calc-display-error' : ''}`} aria-live="polite">
            {expression && <span className="calc-display-expr">{expression}</span>}
            <span className="calc-display-value">{display}</span>
          </div>
          <div className="calc-keys">
            {KEYS.flat().map((key) => {
              const isEq = key === '=';
              const isOp = ['÷', '×', '−', '+'].includes(key);
              const isClear = key === 'C';
              return (
                <button
                  key={key}
                  type="button"
                  className={`calc-key${isOp ? ' calc-op' : ''}${isEq ? ' calc-eq' : ''}${
                    isClear ? ' calc-clear' : ''
                  }`}
                  data-key={key}
                  onClick={() => press(key)}
                >
                  {key}
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
