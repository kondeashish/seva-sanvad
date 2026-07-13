'use client';

import * as React from 'react';

export interface UseCountUpOptions {
  /** Animation duration in ms. Default 1600. */
  duration?: number;
  /** Starting value. Default 0. */
  start?: number;
  /** Decimal places kept for the returned value (e.g. 1 for ratings). */
  decimals?: number;
  /** Only count once (default). */
  once?: boolean;
}

/**
 * Animated count-up. Attach the returned `ref` to the element you want to watch;
 * the number animates from `start` to `end` (easeOutCubic) the first time the
 * element scrolls into view. Snaps straight to `end` when the user prefers
 * reduced motion or IntersectionObserver is unavailable.
 */
export function useCountUp<T extends HTMLElement = HTMLDivElement>(
  end: number,
  { duration = 1600, start = 0, decimals = 0, once = true }: UseCountUpOptions = {},
) {
  const ref = React.useRef<T | null>(null);
  const [value, setValue] = React.useState(start);
  const rafRef = React.useRef<number | null>(null);
  const ranRef = React.useRef(false);

  React.useEffect(() => {
    const factor = Math.pow(10, decimals);
    const snap = () => setValue(Math.round(end * factor) / factor);

    const run = () => {
      if (ranRef.current) return;
      ranRef.current = true;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        snap();
        return;
      }

      const t0 = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = start + (end - start) * eased;
        setValue(Math.round(current * factor) / factor);
        if (progress < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          snap();
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    };

    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      // Can't observe — just show the final value.
      snap();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            run();
            if (once) observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.3 },
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [end, start, duration, decimals, once]);

  return { ref, value };
}
