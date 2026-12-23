import { useEffect, useRef } from 'react';
import { mountApp } from './App.js';
import { loadFinanceCore } from './lib/wasmCore';
import { EngineStatusBadge } from './components/EngineStatusBadge';

/**
 * React + TypeScript root wrapper untuk transisi inkremental dari Vanilla JS.
 * Seluruh komponen baru/hasil redesign dapat ditulis langsung dalam `.tsx`,
 * sementara panel lama tetap berjalan stabil tanpa merusak 263 test yang ada.
 */
export function ReactApp() {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void loadFinanceCore();
    const el = hostRef.current;
    if (!el) return;
    const cleanup = mountApp(el);
    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, []);

  return (
    <>
      <div ref={hostRef} />
      <div
        style={{
          position: 'fixed',
          left: '12px',
          bottom: '12px',
          zIndex: 50,
          pointerEvents: 'none',
          opacity: 0.82,
        }}
      >
        <EngineStatusBadge />
      </div>
    </>
  );
}

export default ReactApp;
