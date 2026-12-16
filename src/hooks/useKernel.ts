import { useEffect, useState } from 'react';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { loadKernel } from '../lib/geometry/kernel';

export type KernelState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

let loading: Promise<void> | null = null;
let loaded = false;

const ensureKernel = () => {
  loading ??= loadKernel(wasmUrl).then(() => {
    loaded = true;
  });
  return loading;
};

/** Loads the geometry kernel (WASM) once for the whole page. */
export function useKernel(): KernelState {
  const [state, setState] = useState<KernelState>(loaded ? { status: 'ready' } : { status: 'loading' });
  useEffect(() => {
    let current = true;
    ensureKernel().then(
      () => current && setState({ status: 'ready' }),
      (error: unknown) => {
        loading = null;
        if (current) setState({ status: 'error', message: error instanceof Error ? error.message : String(error) });
      },
    );
    return () => {
      current = false;
    };
  }, []);
  return state;
}
