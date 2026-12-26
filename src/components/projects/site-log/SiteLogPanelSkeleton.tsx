"use client";

import { Skeleton } from "@/components/ui/skeleton";

type Props = {
  showTemplatesTab?: boolean;
};

export function SiteLogPanelSkeleton({ showTemplatesTab = true }: Props) {
  return (
    <div
      className="flex min-h-0 w-full flex-1 flex-col"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex w-full shrink-0 gap-1 rounded-lg bg-muted p-1">
        {Array.from({ length: showTemplatesTab ? 5 : 4 }).map((_, i) => (
          <Skeleton key={i} className="h-8 flex-1 rounded-md" />
        ))}
      </div>

      <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton
                key={i}
                className="h-8 rounded-full"
                style={{ width: `${72 + (i % 3) * 24}px` }}
              />
            ))}
          </div>

          <Skeleton className="h-32 w-full shrink-0 rounded-md" />

          <Skeleton className="h-10 w-full rounded-md" />

          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-start">
            <Skeleton className="h-10 w-full rounded-md sm:max-w-sm sm:shrink-0" />
            <Skeleton className="h-10 min-w-0 flex-1 rounded-md" />
          </div>

          <div className="space-y-2">
            <Skeleton className="h-4 w-36 rounded-md" />
            <div className="space-y-2 rounded-lg border border-[var(--shell-border-subtle)] p-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="size-4 shrink-0 rounded-sm" />
                  <Skeleton className="h-4 flex-1 rounded-md" />
                  <Skeleton className="h-7 w-20 shrink-0 rounded-md" />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Skeleton className="h-8 w-40 rounded-md" />
            <Skeleton className="h-3 w-56 rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}
