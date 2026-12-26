import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

type SkeletonProps = {
  className?: string;
  "aria-label"?: string;
};

export function PageHeaderSkeleton({ className }: SkeletonProps) {
  return (
    <div className={cn("space-y-3", className)} aria-busy="true" aria-live="polite">
      <Skeleton className="h-8 w-56 max-w-full rounded-md" />
      <Skeleton className="h-4 w-80 max-w-full rounded-md" />
    </div>
  );
}

export function PageGridSkeleton({
  count = 6,
  className,
}: SkeletonProps & { count?: number }) {
  return (
    <div className={cn("grid gap-4 md:grid-cols-3", className)}>
      {Array.from({ length: count }).map((_, index) => (
        <CardContentSkeleton key={index} />
      ))}
    </div>
  );
}

export function PageLoadingSkeleton({ className }: SkeletonProps) {
  return (
    <div className={cn("space-y-6", className)}>
      <PageHeaderSkeleton />
      <PageGridSkeleton />
    </div>
  );
}

export function DocumentPanelSkeleton({ className }: SkeletonProps) {
  return (
    <div className={cn("ui-section space-y-4 p-5", className)} aria-busy="true" aria-live="polite">
      <Skeleton className="h-5 w-32 rounded-md" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-full rounded-md" />
        <Skeleton className="h-4 w-3/4 rounded-md" />
        <Skeleton className="h-4 w-5/6 rounded-md" />
      </div>
    </div>
  );
}

export function CardContentSkeleton({ className }: SkeletonProps) {
  return (
    <div className={cn("ui-section space-y-3 p-5", className)}>
      <Skeleton className="h-5 w-32 rounded-md" />
      <Skeleton className="h-4 w-full rounded-md" />
      <Skeleton className="h-4 w-2/3 rounded-md" />
    </div>
  );
}

export function TableSkeleton({
  rows = 5,
  columns = 4,
  className,
}: SkeletonProps & { rows?: number; columns?: number }) {
  return (
    <div className={cn("space-y-2", className)} aria-busy="true" aria-live="polite">
      <div className="flex gap-3 border-b pb-2">
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton key={i} className="h-4 flex-1 rounded-md" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex gap-3 py-1">
          {Array.from({ length: columns }).map((__, colIndex) => (
            <Skeleton
              key={colIndex}
              className="h-4 flex-1 rounded-md"
              style={{ maxWidth: colIndex === 0 ? "8rem" : undefined }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({
  rows = 6,
  className,
  withAvatar = false,
}: SkeletonProps & { rows?: number; withAvatar?: boolean }) {
  return (
    <ul className={cn("divide-y", className)} aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }).map((_, index) => (
        <li key={index} className="flex items-start gap-3 px-3 py-2.5">
          {withAvatar ? <Skeleton className="size-9 shrink-0 rounded-full" /> : null}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-2/5 rounded-md" />
              <Skeleton className="h-3 w-12 shrink-0 rounded-md" />
            </div>
            <Skeleton className="h-3 w-4/5 rounded-md" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function GroupedListSkeleton({
  groups = 2,
  itemsPerGroup = 3,
  className,
}: SkeletonProps & { groups?: number; itemsPerGroup?: number }) {
  return (
    <div className={cn("space-y-6", className)} aria-busy="true" aria-live="polite">
      {Array.from({ length: groups }).map((_, groupIndex) => (
        <section key={groupIndex} className="space-y-2">
          <Skeleton className="h-4 w-40 rounded-md px-3" />
          <ListSkeleton rows={itemsPerGroup} />
        </section>
      ))}
    </div>
  );
}

export function FormFieldsSkeleton({
  fields = 4,
  className,
}: SkeletonProps & { fields?: number }) {
  return (
    <div className={cn("space-y-4", className)} aria-busy="true" aria-live="polite">
      {Array.from({ length: fields }).map((_, index) => (
        <div key={index} className="space-y-2">
          <Skeleton className="h-3 w-24 rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function DialogSkeleton({ className }: SkeletonProps) {
  return (
    <div className={cn("space-y-6 p-6", className)} aria-busy="true" aria-live="polite">
      <div className="space-y-2 pr-8">
        <Skeleton className="h-7 w-48 rounded-md" />
        <Skeleton className="h-4 w-64 rounded-md" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="space-y-1.5">
            <Skeleton className="h-3 w-20 rounded-md" />
            <Skeleton className="h-5 w-full rounded-md" />
          </div>
        ))}
      </div>
      <Skeleton className="h-24 w-full rounded-md" />
    </div>
  );
}

export function FinanceViewDialogSkeleton({ className }: SkeletonProps) {
  return <DialogSkeleton className={className} />;
}

export function DetailPaneSkeleton({ className }: SkeletonProps) {
  return (
    <div className={cn("flex h-full flex-col gap-4 p-6", className)} aria-busy="true" aria-live="polite">
      <div className="space-y-2 border-b pb-4">
        <Skeleton className="h-6 w-3/5 rounded-md" />
        <Skeleton className="h-4 w-2/5 rounded-md" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-4 w-full rounded-md" />
        <Skeleton className="h-4 w-full rounded-md" />
        <Skeleton className="h-4 w-4/5 rounded-md" />
        <Skeleton className="h-4 w-3/5 rounded-md" />
      </div>
      <Skeleton className="mt-auto h-32 w-full rounded-md" />
    </div>
  );
}

export function WidgetBodySkeleton({
  rows = 3,
  className,
}: SkeletonProps & { rows?: number }) {
  return (
    <div className={cn("space-y-3", className)} aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="space-y-1.5">
          <Skeleton className="h-4 w-2/5 rounded-md" />
          <Skeleton className="h-3 w-3/5 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function ChartWidgetSkeleton({ className }: SkeletonProps) {
  return (
    <div className={cn("flex h-full min-h-[120px] flex-col gap-3", className)} aria-busy="true" aria-live="polite">
      <Skeleton className="h-4 w-24 rounded-md" />
      <Skeleton className="min-h-0 flex-1 rounded-md" />
    </div>
  );
}

export function KpiWidgetSkeleton({ className }: SkeletonProps) {
  return <Skeleton className={cn("h-6 w-12 rounded-md", className)} />;
}

/** Platzhalter für das Bento-Dashboard, solange GridCanvas clientseitig nachlädt. */
export function DashboardGridSkeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3 auto-rows-[56px] sm:grid-cols-2 lg:grid-cols-12 lg:gap-4",
        className
      )}
      aria-busy="true"
      aria-live="polite"
    >
      <Skeleton className="h-[280px] rounded-xl lg:col-span-6" />
      <Skeleton className="h-[280px] rounded-xl lg:col-span-6" />
      {Array.from({ length: 6 }).map((_, index) => (
        <Skeleton key={index} className="h-14 rounded-xl lg:col-span-2" />
      ))}
      <Skeleton className="h-56 rounded-xl lg:col-span-4" />
      <Skeleton className="h-56 rounded-xl lg:col-span-5" />
      <Skeleton className="h-56 rounded-xl lg:col-span-3" />
    </div>
  );
}

export function OrgChartSkeleton({ className }: SkeletonProps) {
  return (
    <div className={cn("flex flex-col items-center gap-6 py-6", className)} aria-busy="true" aria-live="polite">
      <Skeleton className="h-10 w-40 rounded-lg" />
      <div className="flex flex-wrap justify-center gap-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-10 w-32 rounded-lg" />
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-9 w-28 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

export function CalendarSchedulerSkeleton({ className }: SkeletonProps) {
  return (
    <div className={cn("space-y-4 p-4", className)} aria-busy="true" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-8 w-48 rounded-md" />
        <div className="flex gap-2">
          <Skeleton className="size-8 rounded-md" />
          <Skeleton className="size-8 rounded-md" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 7 }).map((_, index) => (
          <Skeleton key={index} className="h-4 rounded-md" />
        ))}
      </div>
      <Skeleton className="h-[420px] w-full rounded-lg" />
    </div>
  );
}

export function PunchClockSkeleton({ className }: SkeletonProps) {
  return (
    <div className={cn("mx-auto max-w-md space-y-6", className)} aria-busy="true" aria-live="polite">
      <div className="space-y-2 text-center">
        <Skeleton className="mx-auto h-8 w-40 rounded-md" />
        <Skeleton className="mx-auto h-4 w-56 rounded-md" />
      </div>
      <Skeleton className="mx-auto size-40 rounded-full" />
      <div className="flex justify-center gap-3">
        <Skeleton className="h-10 w-28 rounded-md" />
        <Skeleton className="h-10 w-28 rounded-md" />
      </div>
    </div>
  );
}

export function SelectFieldSkeleton({ className }: SkeletonProps) {
  return <Skeleton className={cn("h-10 w-full min-w-[12rem] rounded-md", className)} />;
}

export function InlineListSkeleton({ rows = 3, className }: SkeletonProps & { rows?: number }) {
  return (
    <ul className={cn("space-y-2", className)} aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }).map((_, index) => (
        <li key={index}>
          <Skeleton className="h-10 w-full rounded-md" />
        </li>
      ))}
    </ul>
  );
}
