export type SiteLogQualityStatus = "good" | "warning" | "critical" | "none";

export const SITE_LOG_QUALITY_THRESHOLDS = {
  goodMaxDays: 3,
  warningMaxDays: 10,
} as const;

export function computeSiteLogQuality(
  lastOccurredAt: string | null | undefined
): SiteLogQualityStatus {
  if (!lastOccurredAt) return "critical";
  const ms = Date.now() - new Date(lastOccurredAt).getTime();
  if (!Number.isFinite(ms)) return "critical";
  const days = Math.floor(ms / 86_400_000);
  if (days <= SITE_LOG_QUALITY_THRESHOLDS.goodMaxDays) return "good";
  if (days <= SITE_LOG_QUALITY_THRESHOLDS.warningMaxDays) return "warning";
  return "critical";
}

export function siteLogQualityDotClass(status: SiteLogQualityStatus): string {
  switch (status) {
    case "good":
      return "bg-[var(--status-ok)]";
    case "warning":
      return "bg-[var(--status-warn)]";
    case "critical":
      return "bg-[var(--status-bad)]";
    default:
      return "bg-[var(--color-neutral-300)]";
  }
}

export function siteLogQualityTextClass(status: SiteLogQualityStatus): string {
  switch (status) {
    case "good":
      return "text-[var(--status-ok-fg)]";
    case "warning":
      return "text-[var(--status-warn-fg)]";
    case "critical":
      return "text-[var(--status-bad-fg)]";
    default:
      return "text-muted-foreground";
  }
}
