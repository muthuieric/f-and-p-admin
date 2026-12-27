import { Skeleton } from "@/components/common/states";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading users" className="space-y-4">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-96" />
    </div>
  );
}
