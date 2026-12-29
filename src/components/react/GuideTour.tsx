import { useEffect, useState } from 'react';
import type { Language } from '../../types/finance';
import type { TourStep } from '../../lib/tourSteps';
import { BulbIcon, CloseIcon } from './icons';

export function GuideTour({
  steps,
  open,
  onClose,
  lang = 'id',
}: {
  steps: TourStep[];
  open: boolean;
  onClose: () => void;
  lang?: Language;
}) {
  const isEn = lang === 'en';
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (open) setIndex(0);
  }, [open, steps]);

  useEffect(() => {
    if (!open || steps.length === 0) return;
    const step = steps[index];
    const target = document.querySelector<HTMLElement>(step.selector);
    if (!target) return;

    target.classList.add('tour-spotlight-target');
    try {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch {
      // jsdom does not implement scrollIntoView
    }
    return () => {
      target.classList.remove('tour-spotlight-target');
    };
  }, [open, index, steps]);

  if (!open || steps.length === 0) return null;

  const step = steps[index];
  const isFirst = index === 0;
  const isLast = index === steps.length - 1;

  return (
    <div className="tour-bubble-wrap" role="dialog" aria-live="polite" aria-label={isEn ? 'Page guide' : 'Petunjuk halaman'}>
      <div className="tour-bubble">
        <div className="tour-bubble-head">
          <span className="tour-bubble-icon" aria-hidden="true">
            <BulbIcon size={15} />
          </span>
          <strong>{isEn ? step.titleEn : step.titleId}</strong>
          <span className="tour-step-count">
            {index + 1}/{steps.length}
          </span>
          <button
            type="button"
            className="tour-close-btn"
            aria-label={isEn ? 'Close guide' : 'Tutup petunjuk'}
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <p className="tour-bubble-body">{isEn ? step.bodyEn : step.bodyId}</p>
        <div className="tour-bubble-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={isFirst}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            {isEn ? 'Back' : 'Kembali'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              if (isLast) onClose();
              else setIndex((i) => Math.min(steps.length - 1, i + 1));
            }}
          >
            {isLast
              ? isEn ? 'Got it!' : 'Mengerti!'
              : isEn ? 'Next' : 'Lanjut'}
          </button>
        </div>
      </div>
    </div>
  );
}
