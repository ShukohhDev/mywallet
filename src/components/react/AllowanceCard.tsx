import { useState, type CSSProperties } from 'react';
import type { AppState, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import type { NotifyFn, UpdateStateFn } from '../../types/ui';
import { formatIDR } from '../../lib/money';
import { bonusAmounts, splitTotal } from '../../lib/bonus';
import { latePlan } from '../../lib/lateperiod';
import { LIFESTYLES, applyLifestyle, findLifestyle } from '../../lib/lifestyles';
import { isPocketCategory, roundAllocationCategories, roundTo500, totalManualAllocated } from '../../lib/allocation';
import { translate } from '../../lib/i18n';
import { MoneyInput } from './ui/MoneyInput';
import { ProgressBar } from './ui/ProgressBar';
import { AllocationEditor } from './AllocationEditor';

const pctText = (ratio: number) => `${String(Number((ratio * 100).toFixed(1))).replace('.', ',')}%`;

const BONUS_FIELDS: Array<{ key: 'savings' | 'buffer' | 'fun'; label: string; id: string }> = [
  { key: 'savings', label: 'Tabungan', id: 'bonus-savings' },
  { key: 'buffer', label: 'Dana darurat / target', id: 'bonus-buffer' },
  { key: 'fun', label: 'Keinginan', id: 'bonus-fun' },
];

export interface AllowanceCardProps {
  state: AppState;
  derived: DerivedState;
  update: UpdateStateFn;
  notify?: NotifyFn;
  onChangePeriod?: () => void;
  lang?: Language;
}

export function AllowanceCard({
  state,
  derived,
  update,
  notify,
  onChangePeriod,
  lang = 'id',
}: AllowanceCardProps) {
  const isEn = lang === 'en';
  const mode = state.mode;
  const isManual = state.allocationMode === 'manual';
  const manualMap = state.manualAllocations ?? {};
  const manualTotal = isManual ? totalManualAllocated(state) : 0;
  const manualRemaining = state.allowance - manualTotal;

  const [editing, setEditing] = useState(false);
  const [zeroPending, setZeroPending] = useState<string | null>(null);
  const [isLifestyleOpen, setIsLifestyleOpen] = useState(false);
  const [lifestyleChoice, setLifestyleChoice] = useState<string>(state.lifestyle || 'seimbang');
  const [modalLifestyle, setModalLifestyle] = useState<string>(state.lifestyle || 'seimbang');

  const isUnsavedLifestyle = lifestyleChoice !== state.lifestyle;
  const varOn = Boolean(state.incomeVar);
  const bonus = Math.max(0, state.allowanceMax - state.allowance);
  const bonusSplit = {
    savings: state.bonusSplit?.savings ?? 50,
    buffer: state.bonusSplit?.buffer ?? 30,
    fun: state.bonusSplit?.fun ?? 20,
  };
  const totalBonusPct = splitTotal(bonusSplit);
  const amounts = bonusAmounts(bonus, bonusSplit);
  const late = latePlan(state, derived);
  const budget = state.allowance;
  const totalRatio = state.categories.reduce((sum, category) => sum + Math.max(0, category.ratio), 0);
  const pctUsed = budget > 0 ? Math.min(100, Math.round((derived.spentInPeriod / budget) * 100)) : 0;

  function switchAllocationMode(nextMode: 'auto' | 'manual') {
    if (nextMode === (state.allocationMode ?? 'auto')) return;
    if (nextMode === 'manual') {
      update((s) => {
        const snapshot: Record<string, number> = {};
        if (s.allowance > 0) {
          for (const cat of s.categories) {
            if (!isPocketCategory(cat)) continue;
            snapshot[cat.id] = cat.ratio > 0 ? roundTo500(s.allowance * cat.ratio) : 0;
          }
        }
        return {
          ...s,
          allocationMode: 'manual',
          manualAllocations: snapshot,
        };
      });
      notify?.(
        isEn
          ? 'Switched to Manual mode. Current pocket amounts are kept and will reset to Rp 0 next period.'
          : 'Pindah ke Mode Manual. Angka Kartu Saku saat ini dipertahankan dan akan di-reset ke Rp 0 saat ganti periode.',
      );
      return;
    }
    update((s) => ({
      ...s,
      allocationMode: 'auto',
      categories: s.allowance > 0 ? roundAllocationCategories(s.categories, s.allowance) : s.categories,
    }));
    notify?.(
      isEn
        ? 'Switched to Auto mode. Pockets follow your profile ratio automatically.'
        : 'Pindah ke Mode Otomatis. Kartu Saku dibagi otomatis sesuai rasio profil.',
    );
  }

  return (
    <section className="card allowance-card">
      <header className="card-head">
        <div>
          <h2>{translate('allowance.title', lang)}</h2>
          <p className="muted small" style={{ margin: '4px 0 0 0' }}>
            {translate('allowance.tagline', lang)}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div
            className="alloc-mode-toggle"
            role="group"
            aria-label={isEn ? 'Allocation fill mode' : 'Mode pengisian alokasi'}
          >
            <button
              type="button"
              className={`btn btn-sm alloc-mode-btn${!isManual ? ' btn-primary alloc-mode-active' : ' btn-ghost'}`}
              id="btn-alloc-mode-auto"
              aria-pressed={!isManual}
              onClick={() => switchAllocationMode('auto')}
            >
              {isEn ? 'Auto' : 'Otomatis'}
            </button>
            <button
              type="button"
              className={`btn btn-sm alloc-mode-btn${isManual ? ' btn-primary alloc-mode-active' : ' btn-ghost'}`}
              id="btn-alloc-mode-manual"
              aria-pressed={isManual}
              onClick={() => switchAllocationMode('manual')}
            >
              {isEn ? 'Manual' : 'Manual'}
            </button>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-open-lifestyle"
            onClick={() => {
              setModalLifestyle(lifestyleChoice || state.lifestyle || 'seimbang');
              setIsLifestyleOpen(true);
            }}
          >
            {isEn ? 'Lifestyle Mode' : 'Pilih Gaya Hidup'}
          </button>
          {onChangePeriod && (
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-change-period"
              id="btn-change-period"
              onClick={onChangePeriod}
            >
              {translate('allowance.changePeriod', lang)}
            </button>
          )}
        </div>
      </header>

      {isManual && (
        <div
          className={`alloc-manual-banner${state.allowance <= 0 ? ' is-needs-budget' : ''}`}
          role="status"
        >
          {state.allowance <= 0
            ? isEn
              ? 'Manual mode is active. Enter your budget for this period first, then fill each Pocket Card one by one.'
              : 'Mode Manual aktif. Isi jatah periode ini dulu, lalu atur nominal tiap Kartu Saku satu per satu.'
            : isEn
            ? 'Manual mode: pocket amounts do not auto-fill. When the period changes, your budget and pockets reset to Rp 0.'
            : 'Mode Manual: Kartu Saku tidak terisi otomatis. Saat periode berganti, jatah dan Kartu Saku akan di-reset ke Rp 0.'}
        </div>
      )}

      <div className="field">
        <label htmlFor="allowance">
          {mode
            ? isEn
              ? `Pocket money per ${derived.modeLabel?.toLowerCase() || 'period'} (Rp)`
              : `Uang jajan per ${derived.modeLabel?.toLowerCase() || 'periode'} (Rp)`
            : translate('allowance.baseLabel', lang)}
        </label>
        <MoneyInput
          id="allowance"
          placeholder={translate('allowance.placeholder', lang)}
          value={state.allowance}
          onValueChange={(val) => {
            update((s) => ({
              ...s,
              allowance: val,
              categories:
                s.allocationMode !== 'manual' && val > 0
                  ? roundAllocationCategories(s.categories, val)
                  : s.categories,
            }));
          }}
        />
      </div>

      <div className="bonus-block">
        <div className="bonus-row">
          <button
            type="button"
            className={`btn btn-ghost btn-sm btn-toggle-var${varOn ? ' btn-active' : ''}`}
            aria-pressed={varOn}
            onClick={() => {
              const nextVar = !state.incomeVar;
              update((prev) => ({
                ...prev,
                incomeVar: nextVar,
                allowanceMax: nextVar && prev.allowanceMax <= 0 ? prev.allowance : prev.allowanceMax,
              }));
            }}
          >
            {translate('allowance.variableIncome', lang)}
          </button>
        </div>
        {varOn && (
          <>
            <p className="muted small">
              {translate('allowance.varNote', lang, { amount: formatIDR(state.allowance) })}
            </p>
            <div className="field">
              <label htmlFor="allowance-max">{translate('allowance.maxLabel', lang)}</label>
              <MoneyInput
                id="allowance-max"
                placeholder={translate('allowance.maxPlaceholder', lang)}
                value={state.allowanceMax}
                onValueChange={(val) => update((s) => ({ ...s, allowanceMax: val }))}
              />
            </div>
          </>
        )}

        {varOn && bonus > 0 && (
          <div className="bonus-card">
            <header>
              <strong>{isEn ? 'Bonus scenario' : 'Skenario bonus'}</strong>
              <span className="chip">
                {isEn ? 'Base' : 'Dasar'} {formatIDR(state.allowance)}
              </span>
            </header>
            <p className="muted small">
              {isEn ? (
                <>
                  If you get {formatIDR(state.allowanceMax)}, remaining{' '}
                  <strong className="bonus-total">{formatIDR(bonus)}</strong> above base is split:
                </>
              ) : (
                <>
                  Kalau dapat {formatIDR(state.allowanceMax)}, sisa{' '}
                  <strong className="bonus-total">{formatIDR(bonus)}</strong> di atas dasar dibagi:
                </>
              )}
            </p>
            <div className="bonus-fields">
              {BONUS_FIELDS.map((field) => (
                <label key={field.key} className="bonus-field" htmlFor={field.id}>
                  <span>{field.label}</span>
                  <span className="bonus-pct-wrap">
                    <input
                      id={field.id}
                      className="input bonus-pct"
                      type="number"
                      min={0}
                      max={100}
                      value={bonusSplit[field.key] ?? 0}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        update((s) => ({
                          ...s,
                          bonusSplit: {
                            ...s.bonusSplit,
                            [field.key]: Math.min(100, Math.max(0, raw)),
                          },
                        }));
                      }}
                    />
                    %
                  </span>
                </label>
              ))}
            </div>
            {totalBonusPct !== 100 && (
              <p className="bonus-warn">Total persen {totalBonusPct}%, seharusnya 100%.</p>
            )}
            <div className="bonus-amounts">
              {BONUS_FIELDS.map((field) => (
                <span key={field.key} className="chip">
                  {field.label} {formatIDR(amounts[field.key] ?? 0)}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div
        className="lifestyle-row"
        style={{ marginTop: 14, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}
      >
        <label htmlFor="lifestyle-choice" className="small" style={{ fontWeight: 500 }}>
          {translate('allowance.lifestyle', lang)}
        </label>
        <select
          id="lifestyle-choice"
          className="input"
          style={{ maxWidth: 260 }}
          aria-label={translate('allowance.lifestyle', lang)}
          value={lifestyleChoice}
          onChange={(e) => {
            setLifestyleChoice(e.target.value);
            setModalLifestyle(e.target.value);
          }}
        >
          {LIFESTYLES.map((item) => (
            <option key={item.id} value={item.id} title={item.blurb}>
              {item.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn btn-sm btn-apply-lifestyle"
          disabled={!isUnsavedLifestyle}
          onClick={() => {
            update((s) => {
              const styled = applyLifestyle(s.categories, lifestyleChoice);
              return {
                ...s,
                lifestyle: lifestyleChoice,
                categories: s.allowance > 0 ? roundAllocationCategories(styled, s.allowance) : styled,
              };
            });
          }}
        >
          {translate('allowance.apply', lang)}
        </button>
      </div>
      {state.lifestyle && state.lifestyle !== 'seimbang' && (
        <p className="muted small" style={{ margin: '6px 0 0 0' }}>
          Gaya hidup aktif: <strong>{findLifestyle(state.lifestyle).name}</strong> (diterapkan ulang saat ganti profil
          alokasi).
        </p>
      )}

      {isLifestyleOpen && (
        <div
          className="lifestyle-modal overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            className="card lifestyle-card"
            style={{
              maxWidth: 400,
              width: '90%',
              background: 'var(--surface)',
              padding: 20,
              borderRadius: 12,
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <h3 style={{ marginTop: 0 }}>{isEn ? 'Choose Lifestyle' : 'Pilih Gaya Hidup'}</h3>
            <div className="lifestyle-options" style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '16px 0' }}>
              {LIFESTYLES.map((ls) => (
                <button
                  key={ls.id}
                  type="button"
                  className={`btn ${modalLifestyle === ls.id ? 'btn-primary' : 'btn-ghost'} lifestyle-option-btn`}
                  style={{ textAlign: 'left', justifyContent: 'flex-start', padding: '10px 14px' }}
                  onClick={() => setModalLifestyle(ls.id)}
                >
                  <div>
                    <div>
                      <strong>{ls.name}</strong>
                    </div>
                    <div className="muted small">{ls.blurb}</div>
                  </div>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost btn-sm btn-cancel-lifestyle" onClick={() => setIsLifestyleOpen(false)}>
                {isEn ? 'Cancel' : 'Batal'}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm btn-save-lifestyle"
                onClick={() => {
                  update((s) => {
                    const styled = applyLifestyle(s.categories, modalLifestyle);
                    return {
                      ...s,
                      lifestyle: modalLifestyle,
                      categories: s.allowance > 0 ? roundAllocationCategories(styled, s.allowance) : styled,
                    };
                  });
                  setLifestyleChoice(modalLifestyle);
                  setIsLifestyleOpen(false);
                }}
              >
                {isEn ? 'Apply' : 'Terapkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {state.allowance > 0 && mode && (
        <>
          <p className="muted small" style={{ margin: '8px 0 12px' }}>
            {isEn ? 'Equiv.' : 'Setara'} {formatIDR(derived.daily)}/{isEn ? 'day' : 'hari'} ·{' '}
            {formatIDR(derived.weekly)}/{isEn ? 'week' : 'minggu'} · {formatIDR(derived.monthly)}/
            {isEn ? 'month' : 'bulan'}
          </p>

          <div className="safe" role="region" aria-label="Status anggaran belanja hari ini">
            <div className="safe-header-row">
              <span className="safe-label">{translate('allowance.safeSpend', lang)}</span>
              <span className="chip">
                {derived.period
                  ? isEn
                    ? `Day ${derived.elapsedDays + 1}`
                    : `Hari ke-${derived.elapsedDays + 1}`
                  : isEn
                  ? 'Today'
                  : 'Hari ini'}
              </span>
            </div>
            <strong className="safe-value">{formatIDR(derived.safeToSpend)}</strong>
            <div className="safe-sub-row">
              <span className="muted small">
                {isEn ? 'Remaining' : 'Sisa'}{' '}
                <strong className="tabular-nums" style={{ color: 'var(--text)' }}>
                  {formatIDR(derived.remainingInPeriod)}
                </strong>{' '}
                {isEn ? 'of' : 'dari'} {formatIDR(budget)} {isEn ? 'for this period' : 'untuk periode ini'}
              </span>
            </div>
            <div style={{ margin: '10px 0' }}>
              <ProgressBar percent={pctUsed} color="var(--accent)" height={10} />
            </div>
            <div className="safe-footer-meta muted small">
              <span>
                {translate('allowance.spent', lang)}:{' '}
                <strong className="tabular-nums">{formatIDR(derived.spentInPeriod)}</strong> ({pctUsed}%)
              </span>
              <span>
                {translate('allowance.remaining', lang)}:{' '}
                <strong className="tabular-nums">{formatIDR(derived.remainingInPeriod)}</strong>
              </span>
            </div>
          </div>

          {late && (
            <div className="late-card" style={{ marginTop: 14 }}>
              <header>
                <strong>{translate('allowance.lateTitle', lang)}</strong>
                <span className="chip">
                  {isEn ? 'Remaining' : 'Sisa'} {formatIDR(late.remaining)}
                </span>
              </header>
              <p className="muted small">{late.text}</p>
              <ul className="late-changes">
                {late.changes.map((change) => (
                  <li key={change.id}>
                    {change.name}: {pctText(change.before)} → <strong>{pctText(change.after)}</strong>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="btn btn-sm btn-apply-late"
                onClick={() => {
                  update((prev) => ({
                    ...prev,
                    categories: prev.categories.map((c) => {
                      const ch = late.changes.find((item) => item.id === c.id);
                      return ch ? { ...c, ratio: ch.after } : c;
                    }),
                  }));
                  notify?.(
                    isEn ? 'Allocation updated for the rest of the period.' : 'Alokasi diperbarui untuk sisa periode.',
                  );
                }}
              >
                {translate('allowance.applyLate', lang)}
              </button>
            </div>
          )}

          <h3 className="section-title" style={{ marginTop: 16 }}>
            {translate('allowance.allocResult', lang)}
          </h3>
          {isManual ? (
            <>
              <div className="wallet-grid alloc-cards">
                {state.categories
                  .filter((cat) => isPocketCategory(cat))
                  .map((cat) => {
                    const manualVal = Math.max(0, Math.round(manualMap[cat.id] ?? 0));
                    const sharePct = state.allowance > 0 ? manualVal / state.allowance : 0;
                    return (
                      <article
                        key={cat.id}
                        className="wallet"
                        style={{ '--wallet-color': cat.color } as CSSProperties}
                      >
                        <header>
                          <span className="wallet-dot" />
                          <h3>{cat.name}</h3>
                        </header>
                        <MoneyInput
                          id={`alloc-${cat.id}`}
                          className="alloc-val-input"
                          style={{ width: '100%' }}
                          value={manualVal}
                          onValueChange={(val) => {
                            const nextVal = Math.max(0, Math.round(val));
                            update((prev) => ({
                              ...prev,
                              manualAllocations: {
                                ...(prev.manualAllocations ?? {}),
                                [cat.id]: nextVal,
                              },
                            }));
                          }}
                        />
                        <p className="muted small">
                          {pctText(sharePct)} {translate('allowance.fromPocket', lang)}
                        </p>
                      </article>
                    );
                  })}
              </div>
              <p className="muted small alloc-manual-summary">
                {isEn
                  ? `Allocated ${formatIDR(manualTotal)} of ${formatIDR(state.allowance)}`
                  : `Teralokasi ${formatIDR(manualTotal)} dari ${formatIDR(state.allowance)}`}
                {manualRemaining >= 0
                  ? isEn
                    ? ` · ${formatIDR(manualRemaining)} left to assign.`
                    : ` · Sisa belum dibagi ${formatIDR(manualRemaining)}.`
                  : ''}
              </p>
              {manualRemaining < 0 && (
                <p className="bonus-warn">
                  {isEn
                    ? `Pocket allocations exceed your budget by ${formatIDR(Math.abs(manualRemaining))}.`
                    : `Total Kartu Saku melebihi jatah periode sebesar ${formatIDR(Math.abs(manualRemaining))}.`}
                </p>
              )}
            </>
          ) : (
            <>
              <div className="wallet-grid alloc-cards">
                {state.categories
                  .filter((cat) => cat.ratio > 0 || cat.id === zeroPending)
                  .map((cat) => (
                    <article
                      key={cat.id}
                      className="wallet"
                      style={{ '--wallet-color': cat.color } as CSSProperties}
                    >
                      <header>
                        <span className="wallet-dot" />
                        <h3>{cat.name}</h3>
                      </header>
                      <MoneyInput
                        id={`alloc-${cat.id}`}
                        className="alloc-val-input"
                        style={{ width: '100%' }}
                        value={cat.id === zeroPending ? 0 : roundTo500(state.allowance * cat.ratio)}
                        onValueChange={(val) => {
                          if (state.allowance <= 0) return;
                          if (val <= 0) {
                            setZeroPending(cat.id);
                            return;
                          }
                          setZeroPending(null);
                          const ratio = val / state.allowance;
                          update((prev) => ({
                            ...prev,
                            categories: prev.categories.map((c) => (c.id === cat.id ? { ...c, ratio } : c)),
                          }));
                        }}
                        onBlur={() => {
                          if (zeroPending === cat.id) {
                            setZeroPending(null);
                            update((prev) => ({
                              ...prev,
                              categories: prev.categories.map((c) => (c.id === cat.id ? { ...c, ratio: 0 } : c)),
                            }));
                          }
                        }}
                      />
                      <p className="muted small">
                        {pctText(cat.ratio)} {translate('allowance.fromPocket', lang)}
                      </p>
                    </article>
                  ))}
              </div>
              <p className="muted small">
                {isEn ? 'Total allocation' : 'Total alokasi'} = {formatIDR(state.allowance)} (
                {Math.round(totalRatio * 100)}% {isEn ? 'of pocket money' : 'dari uang jajan'}).
              </p>
              {Math.abs(totalRatio - 1) > 0.0005 && (
                <p className="bonus-warn">
                  {isEn
                    ? `Total allocation percent ${pctText(totalRatio)}, should be 100%.`
                    : `Total persen alokasi ${pctText(totalRatio)}, seharusnya 100%.`}
                </p>
              )}
            </>
          )}

          {!editing && (
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-open-alloc-editor"
              onClick={() => setEditing(true)}
            >
              {translate('allowance.editAlloc', lang)}
            </button>
          )}
        </>
      )}

      {editing && (
        <div className="alloc-editor-slot">
          <AllocationEditor state={state} update={update} onDone={() => setEditing(false)} lang={lang} />
        </div>
      )}
    </section>
  );
}
