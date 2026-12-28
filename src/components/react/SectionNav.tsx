import { useRef, useLayoutEffect, useState, type ReactNode } from 'react';
import type { Language } from '../../types/finance';
import { NAV_ICONS } from './icons';

export interface NavItem {
  id: string;
  label: string;
}

export interface SectionNavProps {
  items: NavItem[];
  openId: string;
  onOpen: (id: string) => void;
  extraActions?: ReactNode;
  isSticky?: boolean;
  lang?: Language;
}

export function SectionNav({
  items,
  openId,
  onOpen,
  extraActions,
  isSticky = false,
  lang = 'id',
}: SectionNavProps) {
  const isEn = lang === 'en';
  const navRef = useRef<HTMLElement | null>(null);
  const itemsRef = useRef<HTMLDivElement | null>(null);
  const scrollLeftRef = useRef(0);
  const [notchX, setNotchX] = useState<number | null>(null);

  const updateNotch = () => {
    const navEl = navRef.current;
    const itemsEl = itemsRef.current;
    if (!navEl || !itemsEl) return;
    const activeBtn = itemsEl.querySelector<HTMLButtonElement>('.nav-chip-on');
    if (!activeBtn) {
      setNotchX(null);
      return;
    }
    const navRect = navEl.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    if (navRect.width === 0 || btnRect.width === 0) return;
    const centerX = btnRect.left - navRect.left + btnRect.width / 2;
    setNotchX(Math.round(centerX));
  };

  useLayoutEffect(() => {
    if (itemsRef.current && scrollLeftRef.current > 0) {
      itemsRef.current.scrollLeft = scrollLeftRef.current;
    }
    updateNotch();
  }, [openId, items.length, isSticky]);

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => updateNotch();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <nav
      ref={navRef}
      className={`section-nav section-nav-notch${isSticky ? ' section-nav-sticky' : ''}`}
      aria-label={isEn ? 'Panel navigation' : 'Navigasi panel'}
    >
      {notchX !== null && (
        <span
          className="nav-notch-track"
          style={{ transform: `translateX(${notchX}px)` }}
          aria-hidden="true"
        >
          <span className="nav-notch-cutout" />
          <span className="nav-notch-disc">
            {NAV_ICONS[openId] ?? null}
          </span>
        </span>
      )}
      <div
        className="section-nav-items"
        ref={itemsRef}
        onScroll={(e) => {
          scrollLeftRef.current = e.currentTarget.scrollLeft;
          updateNotch();
        }}
      >
        {items.map((item) => {
          const isActive = openId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-chip${isActive ? ' nav-chip-on' : ''}`}
              data-id={item.id}
              aria-expanded={isActive}
              title={item.label}
              onClick={() => onOpen(item.id)}
            >
              {NAV_ICONS[item.id] && (
                <span className="nav-chip-icon" aria-hidden="true">
                  {NAV_ICONS[item.id]}
                </span>
              )}
              <span className="nav-chip-label">{item.label}</span>
            </button>
          );
        })}
      </div>
      {extraActions && <div className="section-nav-actions">{extraActions}</div>}
    </nav>
  );
}
