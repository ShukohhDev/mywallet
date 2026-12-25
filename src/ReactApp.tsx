import { useEffect } from 'react';
import { App } from './App';
import { loadFinanceCore } from './lib/wasmCore';
import { EngineStatusBadge } from './components/EngineStatusBadge';

/**
 * Root React + TypeScript application wrapper with Rust WASM bootstrap
 * and engine status indicator.
 */
export function ReactApp() {
  useEffect(() => {
    void loadFinanceCore();
  }, []);

  return (
    <>
      <App />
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
