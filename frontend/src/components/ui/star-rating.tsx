'use client';

import * as React from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StarRatingProps {
  value: number;
  onChange: (value: number) => void;
  max?: number;
  disabled?: boolean;
  label?: string;
  className?: string;
}

export function StarRating({
  value,
  onChange,
  max = 5,
  disabled = false,
  label = 'Rating',
  className,
}: StarRatingProps) {
  const stars = React.useMemo(() => Array.from({ length: max }, (_, i) => i + 1), [max]);
  const groupId = React.useId();

  const handleKeyDown = (event: React.KeyboardEvent, star: number) => {
    if (disabled) return;

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      onChange(Math.min(max, (value || 0) + 1));
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      onChange(Math.max(1, (value || 1) - 1));
    } else if (event.key === 'Home') {
      event.preventDefault();
      onChange(1);
    } else if (event.key === 'End') {
      event.preventDefault();
      onChange(max);
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      onChange(star);
    }
  };

  return (
    <fieldset className={cn('border-0 p-0 m-0', className)}>
      <legend className="sr-only">{label}</legend>
      <div
        role="radiogroup"
        aria-label={label}
        className="flex items-center gap-1"
      >
        {stars.map((star) => {
          const isSelected = star <= value;
          return (
            <button
              key={star}
              id={`${groupId}-star-${star}`}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} of ${max} stars`}
              tabIndex={value === star || (value === 0 && star === 1) ? 0 : -1}
              disabled={disabled}
              onClick={() => onChange(star)}
              onKeyDown={(e) => handleKeyDown(e, star)}
              className={cn(
                'rounded p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                isSelected ? 'text-secondary' : 'text-muted-foreground/40 hover:text-muted-foreground',
                disabled && 'cursor-not-allowed opacity-50'
              )}
            >
              <Star className={cn('h-8 w-8', isSelected && 'fill-current')} aria-hidden />
            </button>
          );
        })}
        {value > 0 && (
          <span className="ml-2 text-sm text-muted-foreground" aria-live="polite">
            {value}/{max}
          </span>
        )}
      </div>
    </fieldset>
  );
}
