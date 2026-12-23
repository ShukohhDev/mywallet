import { useEffect, useState } from 'react';
import { loadFinanceCore, type FinanceCoreApi } from '../lib/wasmCore';

export function useFinanceCore() {
  const [backend, setBackend] = useState<FinanceCoreApi['backend']>('ts-fallback');

  useEffect(() => {
    let active = true;
    void loadFinanceCore().then((core) => {
      if (active) setBackend(core.backend);
    });
    return () => {
      active = false;
    };
  }, []);

  return backend;
}

export function EngineStatusBadge() {
  const backend = useFinanceCore();
  const isWasm = backend === 'wasm';
  return (
    <span
      className={`chip engine-badge${isWasm ? ' engine-wasm' : ''}`}
      title={isWasm ? 'Perhitungan dijalankan oleh Rust WebAssembly' : 'Menggunakan fallback TypeScript'}
    >
      {isWasm ? 'Rust WASM' : 'TS Core'}
    </span>
  );
}
