import { Skeleton } from '@/components/ui/skeleton';
import { SkeletonCardList } from '@/components/ui/skeletons';

export default function Loading() {
  return (
    <div className="container-government py-10" role="status" aria-label="Loading">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <SkeletonCardList count={5} />
    </div>
  );
}
