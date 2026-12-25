import type { Language } from '../../../types/finance';

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

export function MiniCalendar({
  id = 'due-day',
  value = 1,
  onChange,
  lang = 'id',
}: {
  id?: string;
  value?: number;
  onChange?: (day: number) => void;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  return (
    <div className="field">
      <label id={`${id}-label`}>
        {isEn ? 'Due date (1-31)' : 'Tgl jatuh tempo (1-31)'}
      </label>
      <div id={id} className="mini-cal" role="radiogroup" aria-labelledby={`${id}-label`}>
        {DAYS.map((day) => (
          <button
            key={day}
            type="button"
            data-day={day}
            role="radio"
            aria-checked={value === day}
            aria-label={isEn ? `Day ${day}` : `Tanggal ${day}`}
            className={`mini-day${value === day ? ' mini-day-on' : ''}`}
            onClick={() => onChange?.(day)}
          >
            {day}
          </button>
        ))}
      </div>
    </div>
  );
}
