import { Skeleton } from "@workspace/ui/components/skeleton";

export default function Loading() {
  return (
    <div className="space-y-8">
      <Skeleton className="h-7 w-28" />
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i} className="space-y-3">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}
