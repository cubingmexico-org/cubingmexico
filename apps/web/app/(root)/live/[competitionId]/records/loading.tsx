import { Skeleton } from "@workspace/ui/components/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-7 w-28" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
