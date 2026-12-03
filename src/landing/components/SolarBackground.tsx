import { type RefObject, useEffect, useRef, useState } from 'react';
import { createSolarScene } from '../scene/createSolarScene';

interface SolarBackgroundProps {
  barFillRef: RefObject<HTMLElement | null>;
  onFrameProgress?: (progress: number, mouseX: number, mouseY: number, reducedMotion: boolean) => void;
}

export function SolarBackground({ barFillRef, onFrameProgress }: SolarBackgroundProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const onFrameProgressRef = useRef(onFrameProgress);
  onFrameProgressRef.current = onFrameProgress;
  const [contextLost, setContextLost] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let controller: ReturnType<typeof createSolarScene> | null = null;
    let cancelled = false;
    // Building the scene takes a few seconds of CPU; start it only after the page text has painted,
    // so visitors see the content immediately and the planets fade in right after.
    const start = () => {
    if (cancelled) return;
    try {
      controller = createSolarScene(container, {
        barFillEl: barFillRef.current,
        onContextLost: (lost) => setContextLost(lost),
        onFrameProgress: (progress, mouseX, mouseY, reducedMotion) => {
          onFrameProgressRef.current?.(progress, mouseX, mouseY, reducedMotion);
        },
      });
    } catch {
      setContextLost(true);
    }
    setReady(true);
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const raf = requestAnimationFrame(() => { timer = setTimeout(start, 50); });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
      controller?.dispose();
    };
  }, [barFillRef]);

  return (
    <>
      <div
        ref={mountRef}
        data-testid="solar-canvas"
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none transition-opacity duration-700"
        style={{ opacity: ready ? 1 : 0 }}
      />
      {contextLost && (
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-10 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 22% 28%, rgba(251, 146, 60, 0.22), transparent 40%), radial-gradient(circle at 75% 65%, rgba(124, 58, 237, 0.24), transparent 55%), #02030a',
          }}
        />
      )}
    </>
  );
}
