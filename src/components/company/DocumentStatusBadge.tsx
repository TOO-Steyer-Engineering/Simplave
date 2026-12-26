"use client";

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]",
  open: "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-[var(--theme-badge-soft-text)]",
  sent: "bg-[color-mix(in_srgb,var(--theme-brand-secondary)_22%,var(--shell-card-bg))] text-[color-mix(in_srgb,var(--theme-brand-secondary)_70%,var(--shell-text-primary))] dark:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_28%,transparent)] dark:text-[var(--theme-badge-soft-text)]",
  finalized: "ui-status ui-status--ok",
  paid: "ui-status ui-status--ok",
  accepted: "ui-status ui-status--ok",
  completed: "ui-status ui-status--ok",
  active: "ui-status ui-status--ok",
  overdue: "ui-status ui-status--warn",
  rejected: "ui-status ui-status--bad",
  cancelled: "ui-status ui-status--bad",
  void: "ui-status ui-status--bad",
  archived: "bg-[var(--shell-muted-bg)] text-[var(--shell-text-secondary)]",
  deprecated: "ui-status ui-status--warn",
  review_ready: "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-[var(--theme-badge-soft-text)]",
};

export type DocumentStatusBadgeProps = {
  status: string;
  label?: string;
  size?: "sm" | "md";
};

export function DocumentStatusBadge({ status, label, size = "sm" }: DocumentStatusBadgeProps) {
  const colors = STATUS_COLORS[status] ?? "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]";
  const sizeClass = size === "md" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-xs";

  return (
    <span className={`inline-block rounded-full font-medium ${colors} ${sizeClass}`}>
      {label ?? status}
    </span>
  );
}
