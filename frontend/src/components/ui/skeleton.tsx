import { cn } from "../../lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-lg bg-slate-200/80 dark:bg-white/10", className)}
    />
  );
}

/** Skeleton row matching the transaction list layout. */
export function TransactionRowSkeleton() {
  return (
    <li className="flex items-center gap-4 px-5 py-3.5">
      <Skeleton className="size-10 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-3.5 w-2/5" />
        <Skeleton className="h-3 w-1/4" />
      </div>
      <Skeleton className="h-4 w-20" />
    </li>
  );
}