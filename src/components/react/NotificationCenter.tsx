import { useEffect, useState } from 'react';
import type { Language } from '../../types/finance';
import type { NotificationItem } from '../../lib/notifications';
import { lockBodyScroll } from '../../lib/scrollLock';
import { CloseIcon } from './icons';

export interface NotificationCenterProps {
  items: NotificationItem[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  lang?: Language;
}

export function NotificationCenter({
  items = [],
  onClose,
  onMarkAllRead,
  onMarkRead,
  lang = 'id',
}: NotificationCenterProps) {
  const isEn = lang === 'en';
  const [filter, setFilter] = useState<'all' | 'finance' | 'reports'>('all');

  useEffect(() => {
    const unlock = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unlock();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  function formatDate(isoString: string) {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString(isEn ? 'en-US' : 'id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  }

  const filteredItems = items.filter((item) => {
    if (filter === 'finance') return item.kind === 'finance';
    if (filter === 'reports') return item.kind === 'admin_reply' || item.kind === 'report_status';
    return true;
  });

  const unreadCount = items.filter((item) => !item.read).length;

  return (
    <>
      <div className="notif-backdrop" aria-hidden="true" onClick={onClose} />
      <div
        className="notif-dropdown card"
        role="region"
        aria-label={isEn ? 'Notification Center' : 'Pusat Notifikasi'}
      >
        <div className="notif-mobile-handle" />
        <div className="notif-header">
          <div className="notif-title-group">
            <h3>{isEn ? 'Updates & Notifications' : 'Kabar & Notifikasi'}</h3>
            {unreadCount > 0 && (
              <span className="notif-count-badge">
                {unreadCount} {isEn ? 'new' : 'baru'}
              </span>
            )}
          </div>
          <div className="notif-actions">
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm notif-btn-action notif-btn-mark-all"
                onClick={onMarkAllRead}
              >
                {isEn ? 'Mark all as read' : 'Tandai sudah dibaca'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm notif-close"
              aria-label={isEn ? 'Close notifications' : 'Tutup notifikasi'}
              onClick={onClose}
            >
              <CloseIcon />
            </button>
          </div>
        </div>

        <div className="notif-tabs">
          <button
            type="button"
            className={`notif-tab${filter === 'all' ? ' notif-tab-active' : ''}`}
            onClick={() => setFilter('all')}
          >
            {isEn ? `All (${items.length})` : `Semua (${items.length})`}
          </button>
          <button
            type="button"
            className={`notif-tab${filter === 'finance' ? ' notif-tab-active' : ''}`}
            onClick={() => setFilter('finance')}
          >
            {isEn ? 'Finance' : 'Keuangan'}
          </button>
          <button
            type="button"
            className={`notif-tab${filter === 'reports' ? ' notif-tab-active' : ''}`}
            onClick={() => setFilter('reports')}
          >
            {isEn ? 'Reports & Feedback' : 'Laporan & Bantuan'}
          </button>
        </div>

        <div className="notif-list" role="feed">
          {filteredItems.length === 0 ? (
            <div className="notif-empty">
              <p className="muted">{isEn ? 'No notifications yet.' : 'Belum ada notifikasi baru.'}</p>
            </div>
          ) : (
            filteredItems.map((item) => (
              <article
                key={item.id}
                className={`notif-item${!item.read ? ' notif-unread' : ''}`}
                data-id={item.id}
              >
                <div className="notif-item-header">
                  <span className={`notif-kind notif-kind-${item.kind}`}>
                    {item.kind === 'finance'
                      ? isEn ? 'Finance Alert' : 'Peringatan Keuangan'
                      : item.kind === 'admin_reply'
                      ? isEn ? 'Admin Reply' : 'Balasan Admin'
                      : isEn ? 'Report Status' : 'Status Laporan'}
                  </span>
                  <time className="notif-time" dateTime={item.created_at ?? item.timestamp}>
                    {formatDate(item.created_at ?? item.timestamp)}
                  </time>
                </div>
                <h4 className="notif-item-title">{item.title}</h4>
                <p className="notif-item-message">{item.message}</p>
                {!item.read && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm notif-read-btn"
                    onClick={() => onMarkRead(item.id)}
                  >
                    {isEn ? 'Mark as read' : 'Tandai dibaca'}
                  </button>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    </>
  );
}
