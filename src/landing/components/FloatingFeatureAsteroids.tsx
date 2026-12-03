// @ts-nocheck -- imported 3D landing component, written without strict index checks
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { FeatureSlide } from '../data/content';
import { damp } from '../scene/math';

interface FloatingFeatureAsteroidsProps {
  features: FeatureSlide[];
  ariaLabel: string;
}

interface AsteroidConfig {
  fx: number;
  fy: number;
  px: number;
  py: number;
  baseRotX: number;
  baseRotY: number;
  baseRotZ: number;
  baseScale: number;
  axDesktop: number;
  ayDesktop: number;
  axCompact: number;
  ayCompact: number;
  ampScale: number;
}

const ASTEROID_CONFIGS: readonly AsteroidConfig[] = [
  {
    fx: 0.36,
    fy: 0.45,
    px: 0.4,
    py: 1.5,
    baseRotX: 4.2,
    baseRotY: -5.6,
    baseRotZ: -2.8,
    baseScale: 0.95,
    axDesktop: 0.04,
    ayDesktop: 0.24,
    axCompact: 0.05,
    ayCompact: 0.08,
    ampScale: 1.05,
  },
  {
    fx: 0.29,
    fy: 0.41,
    px: 2.3,
    py: 0.6,
    baseRotX: -3.6,
    baseRotY: 4.8,
    baseRotZ: 2.5,
    baseScale: 1.02,
    axDesktop: 0.21,
    ayDesktop: 0.86,
    axCompact: 0.94,
    ayCompact: 0.19,
    ampScale: 1.12,
  },
  {
    fx: 0.41,
    fy: 0.32,
    px: 4.1,
    py: 2.7,
    baseRotX: 3.4,
    baseRotY: 5.2,
    baseRotZ: 3.1,
    baseScale: 0.98,
    axDesktop: 0.45,
    ayDesktop: 0.14,
    axCompact: 0.14,
    ayCompact: 0.44,
    ampScale: 1.08,
  },
  {
    fx: 0.33,
    fy: 0.48,
    px: 1.4,
    py: 3.9,
    baseRotX: -4.0,
    baseRotY: -4.6,
    baseRotZ: -2.2,
    baseScale: 0.92,
    axDesktop: 0.58,
    ayDesktop: 0.84,
    axCompact: 0.86,
    ayCompact: 0.56,
    ampScale: 1.15,
  },
  {
    fx: 0.44,
    fy: 0.35,
    px: 5.2,
    py: 2.1,
    baseRotX: 3.0,
    baseRotY: 4.2,
    baseRotZ: -3.2,
    baseScale: 1.03,
    axDesktop: 0.79,
    ayDesktop: 0.22,
    axCompact: 0.04,
    ayCompact: 0.84,
    ampScale: 1.0,
  },
  {
    fx: 0.26,
    fy: 0.39,
    px: 3.1,
    py: 4.8,
    baseRotX: -3.4,
    baseRotY: -5.0,
    baseRotZ: 2.6,
    baseScale: 0.96,
    axDesktop: 0.96,
    ayDesktop: 0.88,
    axCompact: 0.95,
    ayCompact: 0.94,
    ampScale: 1.1,
  },
];

interface CardBounds {
  width: number;
  height: number;
  baseX: number;
  baseY: number;
  ampX: number;
  ampY: number;
}

const MIN_CARD_GAP = 16;

function resolveCollisions(
  tx: number[],
  ty: number[],
  bounds: CardBounds[],
  paused: boolean[],
  fieldW: number,
  fieldH: number,
): void {
  const n = bounds.length;
  for (let iter = 0; iter < 5; iter++) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const bi = bounds[i];
        const bj = bounds[j];
        const minW = (bi.width + bj.width) * 0.5 + MIN_CARD_GAP;
        const minH = (bi.height + bj.height) * 0.5 + MIN_CARD_GAP;
        const dx = tx[j] - tx[i];
        const dy = ty[j] - ty[i];
        const overlapX = minW - Math.abs(dx);
        const overlapY = minH - Math.abs(dy);

        if (overlapX > 0 && overlapY > 0) {
          const pi = paused[i] ? 0 : 1;
          const pj = paused[j] ? 0 : 1;
          const totalW = pi + pj;
          if (totalW === 0) continue;

          const wi = pi / totalW;
          const wj = pj / totalW;

          if (overlapX < overlapY) {
            const dir = dx === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dx);
            tx[i] -= dir * overlapX * wi;
            tx[j] += dir * overlapX * wj;
          } else {
            const dir = dy === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dy);
            ty[i] -= dir * overlapY * wi;
            ty[j] += dir * overlapY * wj;
          }
        }
      }
    }

    for (let i = 0; i < n; i++) {
      const b = bounds[i];
      const minX = b.width * 0.5 + 4;
      const maxX = Math.max(minX, fieldW - b.width * 0.5 - 4);
      const minY = b.height * 0.5 + 4;
      const maxY = Math.max(minY, fieldH - b.height * 0.5 - 4);
      tx[i] = Math.max(minX, Math.min(maxX, tx[i]));
      ty[i] = Math.max(minY, Math.min(maxY, ty[i]));
    }
  }
}

export function FloatingFeatureAsteroids({
  features,
  ariaLabel,
}: FloatingFeatureAsteroidsProps) {
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const pausedRef = useRef<boolean[]>(features.map(() => false));
  const speedRef = useRef<number[]>(features.map(() => 1));
  const hoverMixRef = useRef<number[]>(features.map(() => 0));
  const localTimeRef = useRef<number[]>(features.map((_, idx) => idx * 2.9));
  const posXRef = useRef<number[]>(features.map(() => 0));
  const posYRef = useRef<number[]>(features.map(() => 0));
  const initializedRef = useRef<boolean>(false);
  const boundsRef = useRef<CardBounds[]>([]);
  const fieldSizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });
  const reducedMotionRef = useRef(false);

  const measureAndPlace = useCallback(() => {
    const field = fieldRef.current;
    if (!field) return;

    const fieldW = field.clientWidth;
    const fieldH = field.clientHeight;
    fieldSizeRef.current = { width: fieldW, height: fieldH };

    const isWide = fieldW >= 680;
    const nextBounds: CardBounds[] = [];
    const initX: number[] = [];
    const initY: number[] = [];

    for (let i = 0; i < features.length; i++) {
      const card = cardRefs.current[i];
      const cfg = ASTEROID_CONFIGS[i % ASTEROID_CONFIGS.length];
      const cardW = card ? card.offsetWidth : isWide ? 230 : 190;
      const cardH = card ? card.offsetHeight : 84;

      const padX = cardW * 0.5 + 8;
      const padY = cardH * 0.5 + 8;
      const spanX = Math.max(0, fieldW - padX * 2);
      const spanY = Math.max(0, fieldH - padY * 2);

      const ax = isWide ? cfg.axDesktop : cfg.axCompact;
      const ay = isWide ? cfg.ayDesktop : cfg.ayCompact;

      const baseX = padX + ax * spanX;
      const baseY = padY + ay * spanY;

      const ampX = (isWide ? Math.min(28, fieldW * 0.025) : Math.min(9, fieldW * 0.022)) * cfg.ampScale;
      const ampY = (isWide ? Math.min(20, fieldH * 0.065) : Math.min(8, fieldH * 0.02)) * cfg.ampScale;

      nextBounds.push({
        width: cardW,
        height: cardH,
        baseX,
        baseY,
        ampX,
        ampY,
      });
      initX.push(baseX);
      initY.push(baseY);
    }

    resolveCollisions(
      initX,
      initY,
      nextBounds,
      features.map(() => false),
      fieldW,
      fieldH,
    );

    for (let i = 0; i < nextBounds.length; i++) {
      nextBounds[i].baseX = initX[i];
      nextBounds[i].baseY = initY[i];
    }

    boundsRef.current = nextBounds;
    if (!initializedRef.current) {
      posXRef.current = [...initX];
      posYRef.current = [...initY];
      initializedRef.current = true;
    }
  }, [features.length]);

  const updateFrame = useCallback((dt: number, snapPositions: boolean) => {
    const bounds = boundsRef.current;
    if (bounds.length === 0) return;

    const { width: fieldW, height: fieldH } = fieldSizeRef.current;
    const reduced = reducedMotionRef.current;
    const targetX: number[] = new Array(bounds.length);
    const targetY: number[] = new Array(bounds.length);

    for (let i = 0; i < bounds.length; i++) {
      const b = bounds[i];
      const cfg = ASTEROID_CONFIGS[i % ASTEROID_CONFIGS.length];
      const isPaused = pausedRef.current[i];

      if (!snapPositions) {
        const targetSpeed = reduced || isPaused ? 0 : 1;
        speedRef.current[i] = damp(speedRef.current[i], targetSpeed, isPaused ? 12 : 5, dt);
        hoverMixRef.current[i] = damp(hoverMixRef.current[i], isPaused ? 1 : 0, 11, dt);
        localTimeRef.current[i] += dt * speedRef.current[i];
      }

      if (isPaused && !snapPositions) {
        targetX[i] = posXRef.current[i];
        targetY[i] = posYRef.current[i];
      } else if (reduced) {
        targetX[i] = b.baseX;
        targetY[i] = b.baseY;
      } else {
        const t = localTimeRef.current[i];
        const dx =
          Math.sin(t * cfg.fx + cfg.px) * (b.ampX * 0.68) +
          Math.cos(t * cfg.fx * 0.57 + cfg.py) * (b.ampX * 0.32);
        const dy =
          Math.cos(t * cfg.fy + cfg.py) * (b.ampY * 0.68) +
          Math.sin(t * cfg.fy * 0.63 + cfg.px) * (b.ampY * 0.32);
        targetX[i] = b.baseX + dx;
        targetY[i] = b.baseY + dy;
      }
    }

    resolveCollisions(targetX, targetY, bounds, pausedRef.current, fieldW, fieldH);

    for (let i = 0; i < bounds.length; i++) {
      const card = cardRefs.current[i];
      if (!card) continue;

      const b = bounds[i];
      const cfg = ASTEROID_CONFIGS[i % ASTEROID_CONFIGS.length];
      const t = localTimeRef.current[i];
      const hoverMix = hoverMixRef.current[i];

      if (snapPositions) {
        posXRef.current[i] = targetX[i];
        posYRef.current[i] = targetY[i];
      } else {
        posXRef.current[i] = damp(posXRef.current[i], targetX[i], 8.5, dt);
        posYRef.current[i] = damp(posYRef.current[i], targetY[i], 8.5, dt);
      }

      let rx = cfg.baseRotX;
      let ry = cfg.baseRotY;
      let rz = cfg.baseRotZ;
      if (!reduced) {
        rx += Math.sin(t * 0.47 + cfg.px) * 3.5;
        ry += Math.cos(t * 0.39 + cfg.py) * 4.1;
        rz += Math.sin(t * 0.31 + cfg.px) * 1.7;
      }

      const settle = 1 - hoverMix;
      const finalRx = rx * settle;
      const finalRy = ry * settle;
      const finalRz = rz * settle;
      const finalScale = cfg.baseScale + hoverMix * (1.06 - cfg.baseScale);
      const finalTz = hoverMix * 28;

      const left = posXRef.current[i] - b.width * 0.5;
      const top = posYRef.current[i] - b.height * 0.5;

      card.style.zIndex = hoverMix > 0.08 ? '25' : String(2 + (i % 4));
      card.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, ${finalTz.toFixed(1)}px) rotateX(${finalRx.toFixed(2)}deg) rotateY(${finalRy.toFixed(2)}deg) rotateZ(${finalRz.toFixed(2)}deg) scale(${finalScale.toFixed(4)})`;
    }
  }, []);

  useLayoutEffect(() => {
    reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    initializedRef.current = false;
    measureAndPlace();
    updateFrame(0, true);
  }, [features, measureAndPlace, updateFrame]);

  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = () => {
      reducedMotionRef.current = motionQuery.matches;
      updateFrame(0, true);
    };
    motionQuery.addEventListener('change', onMotionChange);

    const resizeObserver = new ResizeObserver(() => {
      measureAndPlace();
      updateFrame(0, true);
    });
    resizeObserver.observe(field);
    for (const card of cardRefs.current) {
      if (card) resizeObserver.observe(card);
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      updateFrame(dt, false);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, [measureAndPlace, updateFrame]);

  const setCardPaused = (index: number, paused: boolean) => {
    pausedRef.current[index] = paused;
  };

  return (
    <div
      ref={fieldRef}
      className="nostra-asteroid-field"
      role="region"
      aria-label={ariaLabel}
    >
      {features.map(({ Icon, title, text }, index) => (
        <article
          key={title}
          ref={(el) => {
            cardRefs.current[index] = el;
          }}
          tabIndex={0}
          className="nostra-asteroid-card"
          onPointerEnter={() => setCardPaused(index, true)}
          onPointerLeave={() => setCardPaused(index, false)}
          onFocus={() => setCardPaused(index, true)}
          onBlur={() => setCardPaused(index, false)}
        >
          <div className="nostra-asteroid-head">
            <span className="nostra-ico" aria-hidden="true">
              <Icon size={16} strokeWidth={2} />
            </span>
            <h3>{title}</h3>
          </div>
          <p>{text}</p>
        </article>
      ))}
    </div>
  );
}


