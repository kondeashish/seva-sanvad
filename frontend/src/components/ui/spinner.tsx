import * as React from 'react';
import { cn } from '@/lib/utils';

const sizeMap = {
  xs: 'h-3 w-3',
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
  xl: 'h-12 w-12',
} as const;

export interface SpinnerProps extends React.SVGProps<SVGSVGElement> {
  size?: keyof typeof sizeMap;
  /** Accessible label; set to '' to hide from the a11y tree (e.g. inside a labelled button). */
  label?: string;
}

/**
 * Single source-of-truth spinner. Inherits `currentColor`, so set the text color
 * on the element (e.g. `text-primary`). Replaces the many ad-hoc inline SVGs /
 * `Loader2` instances scattered across the app.
 */
export function Spinner({ size = 'md', label = 'Loading', className, ...props }: SpinnerProps) {
  return (
    <svg
      className={cn('animate-spin', sizeMap[size], className)}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      role={label ? 'status' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      {...props}
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

export interface FullPageLoaderProps {
  title?: string;
  subtitle?: string;
  className?: string;
}

/**
 * Centered, full-viewport branded loader. Use for auth/route guards and initial
 * page loads (replaces the hand-rolled centered `Loader2` blocks).
 */
export function FullPageLoader({ title, subtitle, className }: FullPageLoaderProps) {
  return (
    <div
      className={cn('flex min-h-screen items-center justify-center bg-muted/30', className)}
      role="status"
      aria-live="polite"
    >
      <div className="text-center">
        <div className="relative mx-auto mb-4 flex h-12 w-12 items-center justify-center">
          <span className="absolute inline-flex h-full w-full rounded-full bg-primary/20 animate-ping" />
          <Spinner size="lg" label="" className="relative text-primary" />
        </div>
        {title && <h2 className="mb-1 text-lg font-semibold text-foreground">{title}</h2>}
        {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
      </div>
    </div>
  );
}

export interface SectionLoaderProps {
  label?: string;
  className?: string;
  /** Minimum height. Default 'min-h-[50vh]'. */
  minHeightClassName?: string;
}

/** Centered loader sized for a section / Suspense fallback (not full screen). */
export function SectionLoader({
  label,
  className,
  minHeightClassName = 'min-h-[50vh]',
}: SectionLoaderProps) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center gap-3', minHeightClassName, className)}
      role="status"
      aria-live="polite"
    >
      <Spinner size="lg" label="" className="text-primary" />
      {label && <p className="text-sm text-muted-foreground">{label}</p>}
    </div>
  );
}
