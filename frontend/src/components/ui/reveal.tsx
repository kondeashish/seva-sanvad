'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export type RevealDirection = 'up' | 'down' | 'left' | 'right' | 'none';

const OFFSET: Record<RevealDirection, string> = {
  up: 'translateY(28px)',
  down: 'translateY(-28px)',
  left: 'translateX(28px)',
  right: 'translateX(-28px)',
  none: 'none',
};

export interface RevealProps {
  children: React.ReactNode;
  className?: string;
  /** Entrance direction. Default 'up'. */
  direction?: RevealDirection;
  /** Delay in ms before the entrance starts (use to stagger siblings). */
  delay?: number;
  /** Transition duration in ms. Default 600. */
  duration?: number;
  /** Only reveal once (default) or re-trigger each time it enters the viewport. */
  once?: boolean;
  /** Element to render. Default 'div'. */
  as?: React.ElementType;
  style?: React.CSSProperties;
}

/**
 * Scroll-reveal wrapper. Fades + translates its children into view using an
 * IntersectionObserver. Fully no-ops (renders immediately visible) when the
 * user prefers reduced motion or IntersectionObserver is unavailable — so it is
 * safe for accessibility and SSR (initial server + client render both start
 * hidden, then the client effect reveals).
 */
export function Reveal({
  children,
  className,
  direction = 'up',
  delay = 0,
  duration = 600,
  once = true,
  as: Tag = 'div',
  style,
}: RevealProps) {
  const ref = React.useRef<HTMLElement | null>(null);
  const [visible, setVisible] = React.useState(false);
  const [reduced, setReduced] = React.useState(false);

  React.useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setReduced(true);
      setVisible(true);
      return;
    }

    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) observer.unobserve(entry.target);
          } else if (!once) {
            setVisible(false);
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [once]);

  return (
    <Tag
      ref={ref as React.Ref<never>}
      className={cn(className)}
      style={{
        ...style,
        opacity: visible ? 1 : 0,
        transform: visible ? 'none' : OFFSET[direction],
        transition: reduced
          ? undefined
          : `opacity ${duration}ms ease-out, transform ${duration}ms ease-out`,
        transitionDelay: reduced ? undefined : `${delay}ms`,
        willChange: 'opacity, transform',
      }}
    >
      {children}
    </Tag>
  );
}
