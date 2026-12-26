"use client";

import type { SiteLogQualityStatus } from "@/lib/projects/site-log-quality";
import {
  siteLogQualityDotClass,
  siteLogQualityTextClass,
} from "@/lib/projects/site-log-quality";
import { cn } from "@/lib/utils";

export function SiteLogQualityDot({
  status,
  className,
  title,
  size = "sm",
}: {
  status: SiteLogQualityStatus;
  className?: string;
  title?: string;
  size?: "sm" | "md";
}) {
  return (
    <span
      className={cn(
        "inline-block shrink-0 rounded-full",
        size === "md" ? "h-3 w-3" : "h-2.5 w-2.5",
        siteLogQualityDotClass(status),
        className,
      )}
      title={title}
      aria-hidden={title ? undefined : true}
    />
  );
}

/** Ampel + Bewertungstext für Tabellen und Listen */
export function SiteLogQualityIndicator({
  status,
  label,
  className,
}: {
  status: SiteLogQualityStatus;
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-flex min-w-0 max-w-full items-center gap-2", className)}
      title={label}
    >
      <SiteLogQualityDot status={status} size="md" />
      <span
        className={cn(
          "truncate text-xs font-medium leading-tight",
          siteLogQualityTextClass(status),
        )}
      >
        {label}
      </span>
    </span>
  );
}
