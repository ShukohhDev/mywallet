import type { AppState, Goal, Language } from '../../types/finance';
import type { DerivedState } from '../../lib/derive';
import type { UpdateStateFn } from '../../types/ui';
import { formatIDR } from '../../lib/money';
import { activeGoals, effectiveSaved } from '../../lib/state';
import { uid } from '../../lib/id';
import { ageAfter, formatDuration, futureValue, monthsToTarget, requiredDeposit } from '../../lib/savings';
import { translate } from '../../lib/i18n';
import { MoneyInput } from './ui/MoneyInput';
import { ProgressBar } from './ui/ProgressBar';

const defaultDeposit = (derived: DerivedState) => Math.round(derived.monthly * 0.2);
const monthsLeft = (goal: Goal, currentAge: number) => (goal.targetAge - currentAge) * 12;

function projection(goal: Goal, currentAge: number, savingsByGoal: Record<string, number>) {
  const months = monthsLeft(goal, currentAge);
  if (goal.target <= 0 || months <= 0) return null;
  const saved = effectiveSaved(goal, savingsByGoal);
  const need = requiredDeposit({ target: goal.target, saved, months });
  const projected = monthsToTarget({ target: goal.target, saved, deposit: goal.deposit });
  const value = futureValue({ target: goal.target, saved, deposit: goal.deposit, months });
  const deposits = goal.deposit * months;
  return { need, projected, value, months, deposits, interest: Math.max(0, value - saved - deposits) };
}

export function SavingsPanel({
  state,
  derived,
  update,
  lang = 'id',
}: {
  state: AppState;
  derived: DerivedState;
  update: UpdateStateFn;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const goals = Array.isArray(state?.goals) ? state.goals : [];
  const savingsByGoal = derived?.savingsByGoal ?? {};
  const age = state?.currentAge || 0;

  const recommendations = activeGoals(goals)
    .map((goal) => ({ goal, calc: projection(goal, age, savingsByGoal) }))
    .filter((item): item is { goal: Goal; calc: NonNullable<ReturnType<typeof projection>> } => item.calc !== null);

  function addGoal() {
    const goal: Goal = {
      id: uid('goal'),
      name: isEn ? `Goal ${state.goals.length + 1}` : `Target ${state.goals.length + 1}`,
      target: 0,
      saved: 0,
      deposit: defaultDeposit(derived),
      targetAge: Math.max(18, state.currentAge + 1),
      primary: state.goals.length === 0,
      active: true,
    };
    update((s) => ({ ...s, goals: [...s.goals, goal] }));
  }

  function patchGoal(id: string, patch: Partial<Goal>) {
    update((s) => ({ ...s, goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) }));
  }

  function removeGoal(id: string) {
    update((s) => {
      const rest = s.goals.filter((g) => g.id !== id);
      if (rest.length > 0 && !rest.some((g) => g.primary)) {
        return { ...s, goals: rest.map((g, idx) => (idx === 0 ? { ...g, primary: true } : g)) };
      }
      return { ...s, goals: rest };
    });
  }

  return (
    <section className="card savings-panel">
      <header className="card-head">
        <h2>{translate('savings.title', lang)}</h2>
        <span className="muted small">{translate('savings.sub', lang)}</span>
      </header>

      <div className="field field-inline">
        <label htmlFor="age-now">{translate('savings.ageLabel', lang)}</label>
        <input
          id="age-now"
          className="input input-narrow"
          type="number"
          min={1}
          max={90}
          value={state.currentAge}
          onChange={(e) => update((s) => ({ ...s, currentAge: Math.max(1, Number(e.target.value) || 1) }))}
        />
        <span className="muted small">{translate('savings.ageUnit', lang)}</span>
      </div>

      <div className="goal-list">
        {goals.map((goal) => {
          const months = monthsLeft(goal, age);
          const logged = savingsByGoal[goal.id] ?? 0;
          const savedNow = effectiveSaved(goal, savingsByGoal);
          const percent = goal.target > 0 ? Math.round((savedNow / goal.target) * 100) : 0;

          return (
            <article
              key={goal.id}
              className={`goal${goal.primary ? ' goal-primary' : ''}${goal.active ? '' : ' goal-off'}`}
              data-id={goal.id}
            >
              <header className="goal-head">
                <input
                  className="input input-name"
                  value={goal.name}
                  aria-label={isEn ? 'Goal name' : 'Nama target'}
                  onChange={(e) => patchGoal(goal.id, { name: e.target.value })}
                />
                <div className="goal-head-actions">
                  <button
                    type="button"
                    className={`btn btn-ghost btn-sm btn-toggle-active${goal.active ? ' btn-active' : ''}`}
                    aria-pressed={goal.active}
                    onClick={() => patchGoal(goal.id, { active: !goal.active })}
                  >
                    {goal.active ? translate('savings.active', lang) : translate('savings.inactive', lang)}
                  </button>
                  <button
                    type="button"
                    className={`btn btn-ghost btn-sm btn-set-primary${goal.primary ? ' btn-active' : ''}`}
                    onClick={() =>
                      update((s) => ({ ...s, goals: s.goals.map((item) => ({ ...item, primary: item.id === goal.id })) }))
                    }
                  >
                    {goal.primary ? translate('savings.primary', lang) : translate('savings.setPrimary', lang)}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger btn-delete-goal"
                    onClick={() => removeGoal(goal.id)}
                  >
                    {translate('savings.deleteBtn', lang)}
                  </button>
                </div>
              </header>

              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>{translate('savings.targetAmount', lang)}</label>
                  <MoneyInput
                    className="input-goal-target"
                    value={goal.target}
                    onValueChange={(val) => patchGoal(goal.id, { target: val })}
                  />
                </div>
                <div className="field">
                  <label>{translate('savings.otherSaved', lang)}</label>
                  <MoneyInput
                    className="input-goal-saved"
                    value={goal.saved}
                    onValueChange={(val) => patchGoal(goal.id, { saved: val })}
                  />
                </div>
                <div className="field">
                  <label>{isEn ? 'Actual monthly deposit (Rp)' : 'Setoran riil / bulan (Rp)'}</label>
                  <MoneyInput
                    className="input-goal-deposit"
                    value={goal.deposit}
                    onValueChange={(val) => patchGoal(goal.id, { deposit: val })}
                  />
                </div>
                <div className="field">
                  <label>{isEn ? 'Target age' : 'Dicapai di umur'}</label>
                  <input
                    className="input input-goal-target-age"
                    type="number"
                    min={18}
                    value={goal.targetAge}
                    onChange={(e) => patchGoal(goal.id, { targetAge: Math.max(18, Number(e.target.value) || 18) })}
                  />
                </div>
              </div>

              <div className="goal-progress">
                <div style={{ margin: '8px 0' }}>
                  <ProgressBar percent={percent} color="var(--ok, #2f9e44)" height={8} />
                </div>
                <span className="muted small">
                  {formatIDR(savedNow)} / {formatIDR(goal.target)} ({percent}%)
                  {months > 0
                    ? isEn
                      ? ` · ${formatDuration(months, lang)} left`
                      : ` · ${formatDuration(months, lang)} lagi`
                    : isEn
                    ? ' · target age has passed'
                    : ' · umur target sudah lewat nih'}
                </span>
                {logged > 0 && (
                  <span className="muted small">
                    {isEn
                      ? `= manual balance ${formatIDR(goal.saved)} + from savings category ${formatIDR(logged)}`
                      : `= saldo manual ${formatIDR(goal.saved)} + dari catatan kategori tabungan ${formatIDR(logged)}`}
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <button type="button" className="btn btn-ghost btn-add-goal" onClick={addGoal}>
        {translate('savings.addBtn', lang)}
      </button>
      {state.goals.length === 0 && (
        <p className="muted small">
          {isEn
            ? 'No savings goals yet. Create one to stay motivated!'
            : 'Belum ada target tabungan nih. Bikin satu yuk biar semangat nabungnya!'}
        </p>
      )}

      {recommendations.map(({ goal, calc }) => (
        <div key={goal.id} className="recommend" data-id={goal.id}>
          <h3 className="section-title">
            {isEn ? `Projection for ${goal.name}` : `Perhitungan untuk ${goal.name}`}
          </h3>
          <ul className="rec-list">
            <li>
              <span>{isEn ? 'Recommended deposit' : 'Rekomendasi setoran'}</span>
              <strong>{calc.need === null ? '·' : `${formatIDR(calc.need)} ${isEn ? '/ month' : '/ bulan'}`}</strong>
            </li>
            <li>
              <span>{isEn ? 'Your actual deposit' : 'Setoran riil kamu'}</span>
              <strong>
                {formatIDR(goal.deposit)} {isEn ? '/ month' : '/ bulan'}
              </strong>
            </li>
            <li>
              <span>{isEn ? 'Estimated completion' : 'Perkiraan tercapai'}</span>
              <strong>
                {calc.projected === null
                  ? isEn
                    ? 'Not calculated yet (enter deposit first)'
                    : 'Belum kehitung (masukin setoran dulu yuk)'
                  : calc.projected === 0
                  ? isEn ? 'Already reached' : 'Sudah tercapai'
                  : `${isEn ? 'age' : 'umur'} ${ageAfter(state.currentAge, calc.projected, lang).label} (${formatDuration(calc.projected, lang)})`}
              </strong>
            </li>
            <li>
              <span>
                {isEn ? `Savings value at age ${goal.targetAge}` : `Nilai tabungan di umur ${goal.targetAge}`}
              </span>
              <strong>
                {formatIDR(calc.value)}
                <span className="muted small">
                  {isEn
                    ? ` (deposits ${formatIDR(calc.deposits)} + interest ${formatIDR(calc.interest)})`
                    : ` (setoran ${formatIDR(calc.deposits)} + bunga ${formatIDR(calc.interest)})`}
                </span>
              </strong>
            </li>
          </ul>
        </div>
      ))}
      {state.goals.length > 0 && recommendations.length === 0 && (
        <p className="muted small">
          {isEn
            ? 'No active target to calculate yet. Please activate one of the goals above.'
            : 'Belum ada target aktif yang bisa dihitung nih. Coba aktifkan salah satu target di atas ya.'}
        </p>
      )}
    </section>
  );
}
