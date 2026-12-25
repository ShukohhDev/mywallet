import { useEffect, useState } from 'react';
import type { Language, PeriodMode } from '../../types/finance';
import { PROFILES } from '../../lib/profiles';
import { loadPrefs, savePrefs } from '../../lib/prefs';
import { lockBodyScroll } from '../../lib/scrollLock';

const WIZARD_DESC: Record<string, { id: string; en: string }> = {
  'tinggal-rumah': {
    id: 'Ada jatah kebutuhan rumah: listrik, belanja, internet.',
    en: 'Includes household bills: utilities, groceries, internet.',
  },
  'tinggal-kos': {
    id: 'Fokus anak kos: laundry, WiFi, makan di luar.',
    en: 'Focus on dorm life: laundry, WiFi, dining out.',
  },
};

export interface PeriodPickerProps {
  current: PeriodMode | null;
  onPick: (mode: PeriodMode) => void;
  onCancel?: () => void;
  profile: string;
  onApplyProfile?: (id: string) => void;
  lang?: Language;
}

export function PeriodPicker({
  current,
  onPick,
  onCancel,
  profile,
  onApplyProfile,
  lang = 'id',
}: PeriodPickerProps) {
  const isEn = lang === 'en';
  const onboard = current === null;
  const [profilePicked, setProfilePicked] = useState<boolean>(() => loadPrefs().profilePicked ?? false);
  const [activeProfile, setActiveProfile] = useState(profile);

  useEffect(() => {
    setActiveProfile(profile);
  }, [profile]);

  useEffect(() => {
    return lockBodyScroll();
  }, []);

  const options: Array<{ mode: PeriodMode; title: string; desc: string }> = [
    {
      mode: 'week',
      title: isEn ? '1 Week' : '1 Minggu',
      desc: isEn ? 'Allowance received every week' : 'Uang jajan yang kamu terima tiap minggu',
    },
    {
      mode: 'month',
      title: isEn ? '1 Month' : '1 Bulan',
      desc: isEn ? 'Allowance received every month' : 'Uang jajan yang kamu terima tiap bulan',
    },
  ];

  return (
    <div className={`overlay${onboard ? ' overlay-onboard' : ''}`} role="dialog" aria-modal="true">
      <div className="overlay-card">
        <h1 className="overlay-title">
          {onboard
            ? 'Kalkulator Uang Jajan'
            : isEn ? 'Change allowance period' : 'Ganti periode uang jajan'}
        </h1>
        <p className="overlay-sub">
          {onboard
            ? isEn
              ? 'Choose how often you receive your allowance so we can budget accurately.'
              : 'Pilih dulu uang jajan kamu masuknya tiap apa, supaya alokasinya sesuai.'
            : isEn
            ? 'Budget allocations and recurring income will adjust automatically.'
            : 'Alokasi dan pemasukan otomatis akan ikut menyesuaikan.'}
        </p>

        {onboard && !profilePicked && (
          <div className="wizard-step">
            <p className="profile-label">
              {isEn ? 'Step 1: Where do you live?' : 'Langkah 1: kamu tinggal di mana?'}
            </p>
            <div className="wizard-cards">
              {PROFILES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`wizard-card${activeProfile === item.id ? ' wizard-card-on' : ''}`}
                  data-profile={item.id}
                  onClick={() => {
                    onApplyProfile?.(item.id);
                    savePrefs({ profilePicked: true });
                    setProfilePicked(true);
                    setActiveProfile(item.id);
                  }}
                >
                  <strong className="wizard-card-title">{item.label}</strong>
                  <span className="muted small">{WIZARD_DESC[item.id]?.[lang] || ''}</span>
                </button>
              ))}
            </div>
            <p className="profile-label">
              {isEn
                ? 'Step 2: How often do you receive your allowance?'
                : 'Langkah 2: uang jajan kamu masuknya tiap apa?'}
            </p>
          </div>
        )}

        <div className="period-options">
          {options.map((option) => (
            <button
              key={option.mode}
              type="button"
              className={`period-option${current === option.mode ? ' period-option-active' : ''}`}
              data-mode={option.mode}
              onClick={() => onPick(option.mode)}
            >
              <span className="period-option-title">{option.title}</span>
              <span className="period-option-desc">{option.desc}</span>
            </button>
          ))}
        </div>

        {!onboard && (
          <div className="profile-block">
            <p className="profile-label">{isEn ? 'Allocation profile' : 'Profil alokasi'}</p>
            <div className="profile-chips">
              {PROFILES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`profile-chip${activeProfile === item.id ? ' profile-chip-on' : ''}`}
                  data-profile={item.id}
                  data-label={item.label}
                  onClick={() => {
                    if (item.id === activeProfile) return;
                    const confirmMsg = isEn
                      ? `Apply profile "${item.label}"? Budget ratios will update to match (you can still customize them later).`
                      : `Terapkan profil ${item.label}? Rasio alokasi akan diganti sesuai profil ini (kamu tetap bisa mengubahnya).`;
                    if (!window.confirm(confirmMsg)) return;
                    setActiveProfile(item.id);
                    onApplyProfile?.(item.id);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="muted small">
              {isEn
                ? 'Switching profiles adjusts allocation ratios; transaction data stays safe.'
                : 'Ganti profil menukar rasio alokasi; data transaksi tetap aman.'}
            </p>
          </div>
        )}

        {!onboard && onCancel && (
          <button type="button" className="btn btn-ghost btn-cancel-period" onClick={onCancel}>
            {isEn ? 'Cancel' : 'Batal'}
          </button>
        )}
      </div>
    </div>
  );
}
