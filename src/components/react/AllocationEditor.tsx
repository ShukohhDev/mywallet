import { useState } from 'react';
import type { AppState, CategoryKind, Language } from '../../types/finance';
import type { UpdateStateFn } from '../../types/ui';
import { CATEGORY_COLORS, categoryKind } from '../../lib/state';
import { PROFILES, applyProfile, findProfile } from '../../lib/profiles';
import { applyLifestyle } from '../../lib/lifestyles';
import { roundAllocationCategories } from '../../lib/allocation';
import { uid } from '../../lib/id';

interface EditorRow {
  id: string;
  name: string;
  color: string;
  optional: boolean;
  builtin: boolean;
  kind: CategoryKind;
}

const pctOf = (value: string | number | undefined): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

const fmtPct = (value: number): string => String(Math.round(value * 10) / 10);
const sumText = (value: number): string => fmtPct(value).replace('.', ',');

function buildRows(state: AppState): EditorRow[] {
  const defOptional = new Map<string, boolean>();
  for (const profile of PROFILES) {
    for (const entry of profile.ratios) defOptional.set(entry.id, Boolean(entry.optional));
  }

  const rows: EditorRow[] = state.categories.map((category) => ({
    id: category.id,
    name: category.name,
    color: category.color,
    optional: Boolean(category.optional) || Boolean(defOptional.get(category.id)),
    builtin: Boolean(category.builtin),
    kind: categoryKind(category),
  }));
  const ids = new Set(rows.map((row) => row.id));
  const names = new Set(rows.map((row) => row.name.trim().toLowerCase()));

  PROFILES.forEach((profile) => {
    profile.ratios.forEach((entry, index) => {
      if (ids.has(entry.id) || names.has(entry.name.toLowerCase())) return;
      rows.push({
        id: entry.id,
        name: entry.name,
        color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
        optional: Boolean(entry.optional),
        builtin: true,
        kind: categoryKind({ id: entry.id }),
      });
      ids.add(entry.id);
      names.add(entry.name.toLowerCase());
    });
  });
  return rows;
}

function balanceDraft(draftObj: Record<string, string>, activeRows: EditorRow[]) {
  if (activeRows.length === 0) return;
  const currentTotal = activeRows.reduce((sum, r) => sum + pctOf(draftObj[r.id] ?? '0'), 0);
  if (currentTotal <= 0) return;
  const delta = Math.round((100 - currentTotal) * 10) / 10;
  if (Math.abs(delta) > 0.001 && Math.abs(delta) <= 1.0) {
    let maxRow = activeRows[0];
    let maxVal = -1;
    for (const r of activeRows) {
      const val = pctOf(draftObj[r.id] ?? '0');
      if (val > maxVal) {
        maxVal = val;
        maxRow = r;
      }
    }
    const adjusted = Math.max(0, Math.round((pctOf(draftObj[maxRow.id] ?? '0') + delta) * 10) / 10);
    draftObj[maxRow.id] = fmtPct(adjusted);
  }
}

export interface AllocationEditorProps {
  state: AppState;
  update: UpdateStateFn;
  onDone: () => void;
  lang?: Language;
}

export function AllocationEditor({ state, update, onDone, lang = 'id' }: AllocationEditorProps) {
  const isEn = lang === 'en';

  const [rows, setRows] = useState<EditorRow[]>(() => buildRows(state));
  const [off, setOff] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(state.categories.filter((c) => c.off).map((c) => [c.id, true])),
  );
  const [draft, setDraft] = useState<Record<string, string>>(() => {
    const initialRows = buildRows(state);
    const byId = new Map(state.categories.map((c) => [c.id, c]));
    const d: Record<string, string> = Object.fromEntries(
      initialRows.map((row) => {
        const category = byId.get(row.id);
        const pct = category ? (category.off ? (category.baseRatio ?? 0) * 100 : category.ratio * 100) : 0;
        return [row.id, fmtPct(pct)];
      }),
    );
    const offMap = Object.fromEntries(state.categories.filter((c) => c.off).map((c) => [c.id, true]));
    balanceDraft(d, initialRows.filter((r) => !offMap[r.id]));
    return d;
  });
  const [newName, setNewName] = useState('');

  const activeProfile = findProfile(state.profile);
  const otherProfile = PROFILES.find((profile) => profile.id !== state.profile) ?? PROFILES[0];
  const otherMap = new Map(otherProfile.ratios.map((entry) => [entry.id, entry.ratio * 100]));
  const otherSum = otherProfile.ratios.reduce((total, entry) => total + entry.ratio, 0) * 100;

  const pct = (id: string, d = draft) => pctOf(d[id] ?? '0');

  const activeSum = Math.round(rows.reduce((total, row) => (off[row.id] ? total : total + pct(row.id)), 0) * 10) / 10;
  const sumOk = Math.abs(activeSum - 100) <= 0.1;
  const remaining = Math.round((100 - activeSum) * 10) / 10;

  function toggleOff(row: EditorRow) {
    const value = pct(row.id);
    const nextDraft = { ...draft };
    const nextOff = { ...off };

    const scaleOthers = (factor: number, offSnapshot: Record<string, boolean>) => {
      for (const r of rows) {
        if (r.id === row.id || offSnapshot[r.id]) continue;
        nextDraft[r.id] = fmtPct(pctOf(nextDraft[r.id] ?? '0') * factor);
      }
      const otherActiveRows = rows.filter((r) => r.id !== row.id && !offSnapshot[r.id]);
      const targetSum = Math.round((100 - value) * 10) / 10;
      const currentOtherSum = otherActiveRows.reduce((sum, r) => sum + pctOf(nextDraft[r.id] ?? '0'), 0);
      const delta = Math.round((targetSum - currentOtherSum) * 10) / 10;
      if (Math.abs(delta) > 0.001 && Math.abs(delta) <= 1.0 && otherActiveRows.length > 0) {
        let maxRow = otherActiveRows[0];
        let maxVal = -1;
        for (const r of otherActiveRows) {
          const val = pctOf(nextDraft[r.id] ?? '0');
          if (val > maxVal) {
            maxVal = val;
            maxRow = r;
          }
        }
        const adjusted = Math.max(0, Math.round((pctOf(nextDraft[maxRow.id] ?? '0') + delta) * 10) / 10);
        nextDraft[maxRow.id] = fmtPct(adjusted);
      }
    };

    if (nextOff[row.id]) {
      const factor = (100 - value) / 100;
      if (factor > 0) scaleOthers(factor, nextOff);
      delete nextOff[row.id];
    } else {
      if (value < 100) scaleOthers(100 / (100 - value), nextOff);
      nextOff[row.id] = true;
    }

    setDraft(nextDraft);
    setOff(nextOff);
  }

  function autoBalance() {
    const activeRows = rows.filter((r) => !off[r.id]);
    if (activeRows.length === 0) return;

    const nextDraft = { ...draft };
    const currentTotal = activeRows.reduce((sum, r) => sum + pct(r.id), 0);
    if (currentTotal <= 0) {
      const equalShare = Math.floor((100 / activeRows.length) * 10) / 10;
      const rem = Math.round((100 - equalShare * activeRows.length) * 10) / 10;
      activeRows.forEach((r, idx) => {
        nextDraft[r.id] = fmtPct(equalShare + (idx === 0 ? rem : 0));
      });
      setDraft(nextDraft);
      return;
    }

    const factor = 100 / currentTotal;
    let distributed = 0;
    const calculated: Array<{ id: string; val: number }> = [];

    activeRows.forEach((r) => {
      const scaled = Math.round(pct(r.id) * factor * 10) / 10;
      calculated.push({ id: r.id, val: scaled });
      distributed += scaled;
    });

    const delta = Math.round((100 - distributed) * 10) / 10;
    if (Math.abs(delta) > 0.01 && calculated.length > 0) {
      let maxIdx = 0;
      calculated.forEach((c, idx) => {
        if (c.val > calculated[maxIdx].val) maxIdx = idx;
      });
      calculated[maxIdx].val = Math.round((calculated[maxIdx].val + delta) * 10) / 10;
    }

    calculated.forEach((c) => {
      nextDraft[c.id] = fmtPct(c.val);
    });
    setDraft(nextDraft);
  }

  function addRow() {
    const name = newName.trim();
    if (name === '' || rows.some((row) => row.name.trim().toLowerCase() === name.toLowerCase())) return;
    const row: EditorRow = {
      id: uid('cat'),
      name,
      color: CATEGORY_COLORS[rows.length % CATEGORY_COLORS.length],
      optional: false,
      builtin: false,
      kind: 'harian',
    };
    setRows((prev) => [...prev, row]);
    setDraft((prev) => ({ ...prev, [row.id]: '0' }));
    setNewName('');
  }

  function save() {
    if (!sumOk || activeSum <= 0) return;
    update((s) => {
      const byIdMap = new Map(s.categories.map((category) => [category.id, category]));
      const categories = rows.map((row) => {
        const isOff = Boolean(off[row.id]);
        const raw = pct(row.id);
        const previous = byIdMap.get(row.id);
        return {
          id: row.id,
          name: row.name,
          ratio: isOff ? 0 : raw / activeSum,
          builtin: row.builtin,
          color: previous?.color ?? row.color,
          kind: row.kind,
          ...(row.optional ? { optional: true } : {}),
          ...(isOff ? { off: true, baseRatio: raw / 100 } : {}),
        };
      });
      const rounded = s.allowance > 0 ? roundAllocationCategories(categories, s.allowance) : categories;
      return { ...s, categories: rounded };
    });
    onDone();
  }

  function reset() {
    const refreshed = applyLifestyle(applyProfile(state.categories, findProfile(state.profile)), state.lifestyle);
    const refreshedMap = new Map(refreshed.map((category) => [category.id, category]));
    const nextDraft = { ...draft };
    rows.forEach((row) => {
      const category = refreshedMap.get(row.id);
      if (category) nextDraft[row.id] = fmtPct(category.ratio * 100);
    });
    balanceDraft(nextDraft, rows);
    setDraft(nextDraft);
    setOff({});
  }

  return (
    <div className="alloc-edit">
      <div className={`alloc-status-banner ${sumOk ? 'status-ok' : remaining > 0 ? 'status-under' : 'status-over'}`}>
        <div className="alloc-status-info">
          <span className="alloc-status-label">
            {isEn ? 'Running Allocation Total:' : 'Total Alokasi Berjalan:'}
          </span>
          <strong className="alloc-status-pct">{sumText(activeSum)}%</strong>
          <span className="alloc-status-badge">
            {sumOk
              ? isEn ? 'Exact 100%' : 'Pas 100%'
              : remaining > 0
              ? isEn
                ? `Remaining ${sumText(remaining)}% unallocated`
                : `Sisa ${sumText(remaining)}% belum dialokasikan`
              : isEn
              ? `Excess ${sumText(Math.abs(remaining))}% over 100%`
              : `Kelebihan ${sumText(Math.abs(remaining))}% dari 100%`}
          </span>
        </div>
        {!sumOk && (
          <button
            type="button"
            className="btn btn-sm btn-ghost alloc-autobalance-btn"
            title={
              isEn
                ? 'Balance all percentages proportionally to exact 100%'
                : 'Seimbangkan semua persen secara proporsional agar tepat 100%'
            }
            onClick={autoBalance}
          >
            {isEn ? 'Auto Balance' : 'Seimbangkan Otomatis'}
          </button>
        )}
      </div>

      <div className="alloc-table-wrap">
        <table className="alloc-table">
          <thead>
            <tr>
              <th>{isEn ? 'Category' : 'Kategori'}</th>
              <th className="alloc-col-active">{activeProfile.label}</th>
              <th>{otherProfile.label}</th>
              <th>{isEn ? 'Optional?' : 'Opsional?'}</th>
              <th>{isEn ? 'Type' : 'Jenis'}</th>
              <th>{isEn ? 'Action' : 'Aksi'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isOff = Boolean(off[row.id]);
              const other = otherMap.get(row.id);
              return (
                <tr key={row.id} className={isOff ? 'alloc-off' : ''} data-id={row.id}>
                  <td>
                    <span className="alloc-cat">
                      <span className="alloc-dot" style={{ background: row.color }} />
                      {row.name}
                    </span>
                  </td>
                  <td>
                    <input
                      className="input alloc-pct-input"
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      inputMode="decimal"
                      value={draft[row.id] ?? '0'}
                      disabled={isOff}
                      aria-label={`Persen ${row.name}`}
                      onChange={(e) => setDraft((prev) => ({ ...prev, [row.id]: e.target.value }))}
                    />
                  </td>
                  <td className="alloc-pct-static">{other === undefined ? '-' : `${fmtPct(other)}%`}</td>
                  <td className="alloc-toggle-cell">
                    {row.optional ? (
                      <input
                        type="checkbox"
                        checked={!isOff}
                        aria-label={`Opsional ${row.name}`}
                        className="alloc-opt-checkbox"
                        onChange={() => toggleOff(row)}
                      />
                    ) : (
                      <span className="alloc-pct-static">{isEn ? 'No' : 'Tidak'}</span>
                    )}
                  </td>
                  <td>
                    <select
                      className="input alloc-kind"
                      aria-label={`Jenis ${row.name}`}
                      title={`Pilih Jenis Kategori ${row.name}`}
                      value={row.kind}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, kind: e.target.value as CategoryKind } : r)),
                        )
                      }
                    >
                      <option value="harian">{isEn ? 'Daily' : 'Harian'}</option>
                      <option value="keinginan">{isEn ? 'Wants' : 'Keinginan'}</option>
                      <option value="tabungan">{isEn ? 'Savings' : 'Tabungan'}</option>
                    </select>
                  </td>
                  <td className="alloc-action-cell">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-reduce-row"
                      aria-label={`Kurangi alokasi ${row.name}`}
                      disabled={isOff || pct(row.id) === 0}
                      onClick={() => setDraft((prev) => ({ ...prev, [row.id]: '0' }))}
                    >
                      {isEn ? 'Reduce' : 'Kurangi'}
                    </button>
                  </td>
                </tr>
              );
            })}
            <tr className="alloc-total">
              <td>Total</td>
              <td>{sumText(activeSum)}%</td>
              <td>{sumText(otherSum)}%</td>
              <td />
              <td />
              <td />
            </tr>
            <tr className="alloc-total">
              <td>{isEn ? '100% Check' : 'Cek 100%'}</td>
              <td>
                <span className={sumOk ? 'alloc-check alloc-check-ok' : 'alloc-check text-danger'}>
                  {sumOk ? 'OK' : isEn ? 'NOT YET' : 'BELUM'}
                </span>
              </td>
              <td className="alloc-check alloc-check-ok">
                {Math.abs(otherSum - 100) <= 0.1 ? 'OK' : isEn ? 'NOT YET' : 'BELUM'}
              </td>
              <td />
              <td />
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="alloc-add">
        <input
          className="input"
          type="text"
          placeholder={isEn ? 'New category name' : 'Nama kategori baru'}
          value={newName}
          aria-label={isEn ? 'New category name' : 'Nama kategori baru'}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-add-cat"
          disabled={newName.trim() === ''}
          onClick={addRow}
        >
          {isEn ? '+ Add category' : '+ Tambah kategori'}
        </button>
      </div>

      <div className="btn-row">
        <button type="button" className="btn btn-sm btn-save-alloc" disabled={!sumOk} onClick={save}>
          {isEn ? 'Save allocation' : 'Simpan alokasi'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm btn-reset-alloc" onClick={reset}>
          {isEn ? 'Reset to default' : 'Reset ke default'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm btn-cancel-alloc" onClick={onDone}>
          {isEn ? 'Cancel' : 'Batal'}
        </button>
      </div>
    </div>
  );
}
