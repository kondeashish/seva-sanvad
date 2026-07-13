import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  SkeletonStatsGrid,
  SkeletonChartCard,
  SkeletonTable,
} from '@/components/ui/skeletons';

function TitleBar() {
  return (
    <div className="border-b border-gray-200 bg-white shadow-sm">
      <div className="container-government py-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-4 w-72" />
          </div>
          <Skeleton className="h-10 w-36 rounded-md" />
        </div>
      </div>
    </div>
  );
}

export interface DashboardSkeletonProps {
  /** 'overview' = stats + charts + table (role dashboards); 'list' = filters + table. */
  variant?: 'overview' | 'list';
}

/**
 * Full-shape placeholder for the dashboard surface. Mirrors `DashboardLayout`'s
 * title bar plus the common body, so the dynamic-import / route wait shows real
 * structure instead of a lone spinner.
 */
export function DashboardSkeleton({ variant = 'overview' }: DashboardSkeletonProps) {
  return (
    <div
      className="min-h-screen bg-muted/30"
      role="status"
      aria-live="polite"
      aria-label="Loading dashboard"
    >
      <TitleBar />

      <div className="container-government space-y-8 py-8">
        {variant === 'overview' ? (
          <>
            <SkeletonStatsGrid />
            <div className="grid gap-8 lg:grid-cols-3">
              <SkeletonChartCard className="lg:col-span-2" />
              <SkeletonChartCard />
            </div>
          </>
        ) : (
          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-10 w-48" />
            <Skeleton className="h-10 w-36" />
            <Skeleton className="h-10 w-36" />
          </div>
        )}

        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-44" />
          </CardHeader>
          <CardContent>
            <SkeletonTable rows={variant === 'list' ? 8 : 5} columns={5} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
