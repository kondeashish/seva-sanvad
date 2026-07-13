import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="container-government py-12" role="status" aria-label="Loading">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="space-y-2 text-center">
          <Skeleton className="mx-auto h-8 w-1/2" />
          <Skeleton className="mx-auto h-4 w-3/4" />
        </div>
        <Card>
          <CardContent className="space-y-4 p-6">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-40" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
