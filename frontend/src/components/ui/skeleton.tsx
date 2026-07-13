import { cn } from '@/lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Use the moving shimmer sweep instead of the default pulse. */
  shimmer?: boolean;
}

function Skeleton({ className, shimmer = false, ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        'rounded-md bg-muted',
        shimmer ? 'skeleton-shimmer' : 'animate-pulse',
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
