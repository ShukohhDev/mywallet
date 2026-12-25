import { useRef, useLayoutEffect, type ReactNode } from 'react';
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
  const itemsRef = useRef<HTMLDivElement | null>(null);
  const scrollLeftRef = useRef(0);

  useLayoutEffect(() => {
    if (itemsRef.current && scrollLeftRef.current > 0) {
      itemsRef.current.scrollLeft = scrollLeftRef.current;
    }
  });

  return (
    <nav
      className={`section-nav${isSticky ? ' section-nav-sticky' : ''}`}
      aria-label={isEn ? 'Panel navigation' : 'Navigasi panel'}
    >
      <div
        className="section-nav-items"
        ref={itemsRef}
        onScroll={(e) => {
          scrollLeftRef.current = e.currentTarget.scrollLeft;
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
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
      {extraActions && <div className="section-nav-actions">{extraActions}</div>}
    </nav>
  );
}
