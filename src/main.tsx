import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { ReactApp } from './ReactApp';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ReactApp />
    </StrictMode>,
  );
}

if ('serviceWorker' in navigator && (import.meta.env?.PROD || window.location.search.includes('pwa=1'))) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // registrasi offline service worker
    });
  });
}
