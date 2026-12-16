import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { StageController } from './StageController';
import type { Scene } from './types';

interface StageProps {
  scene: Scene | null;
  /** Accessible name of the 3D view. */
  label: string;
  resetLabel: string;
  /** Overlays: messages, view switches. */
  children?: ReactNode;
}

let webglChecked: boolean | undefined;

/** True if this browser can make a WebGL context at all. */
function hasWebGL(): boolean {
  webglChecked ??= (() => {
    try {
      const canvas = document.createElement('canvas');
      return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
    } catch {
      return false;
    }
  })();
  return webglChecked;
}

/** The 3D view: orbit controls, rendering on demand, a reset button. */
export function Stage({ scene, label, resetLabel, children }: StageProps) {
  const mount = useRef<HTMLDivElement>(null);
  const controller = useRef<StageController | null>(null);

  // Declared before the scene effect: effects run in order, so the controller
  // exists by the time the scene arrives - on the second mount of StrictMode too.
  useEffect(() => {
    const element = mount.current;
    if (!element || !hasWebGL()) return;
    try {
      controller.current = new StageController(element);
    } catch (error) {
      console.error('The 3D view could not start', error);
      return;
    }
    return () => {
      controller.current?.dispose();
      controller.current = null;
    };
  }, []);

  useEffect(() => {
    controller.current?.setScene(scene);
  }, [scene]);

  return (
    <section className="relative h-full w-full overflow-hidden bg-stage" aria-label={label}>
      <div ref={mount} className="absolute inset-0" />
      <button
        type="button"
        className="absolute left-3 top-3 flex h-11 w-11 items-center justify-center rounded border border-edge bg-column/80 text-ink hover:bg-column"
        aria-label={resetLabel}
        title={resetLabel}
        onClick={() => controller.current?.resetView()}
      >
        <RotateCcw size={18} aria-hidden />
      </button>
      {children}
    </section>
  );
}
