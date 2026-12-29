import { Skeleton } from "@/components/common/states";

/** Shown at once after a click, while the next page loads */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading page" className="space-y-5 px-4 py-8 sm:px-6 lg:px-8">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}
