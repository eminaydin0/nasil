import { useCallback, useEffect, useRef } from 'react';
import type { Level } from '../../lib/satranc/types';

type Ask = { moves: string[]; fen?: string; level?: Level; hint?: boolean };

/** Düşünme motoruna soru sorar. Yeni soru gelince eskisinin cevabı yok sayılır. */
export function useBrain() {
  const worker = useRef<Worker | null>(null);
  const last = useRef<{ id: number; done: (move: string | null) => void }>({ id: 0, done: () => {} });
  useEffect(() => () => {
    worker.current?.terminate();
    worker.current = null;
  }, []);
  return useCallback((ask: Ask, done: (move: string | null) => void) => {
    if (!worker.current) {
      worker.current = new Worker(new URL('../../lib/satranc/worker.ts', import.meta.url), { type: 'module' });
      worker.current.onmessage = ({ data }) => data.id === last.current.id && last.current.done(data.move);
    }
    const id = last.current.id + 1;
    last.current = { id, done };
    worker.current.postMessage({ id, ...ask });
  }, []);
}
