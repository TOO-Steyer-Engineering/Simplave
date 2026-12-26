"use client";

import { Check, TriangleAlert } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { Button } from "@/components/ui/button";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { useT } from "@/i18n/useT";

export type DocumentMailHandoffStatusProps = {
  status: "not_ready" | "ready" | "handed_off" | "execution_pending";
  blockers: Array<{ key: string; i18nKey: string }>;
  recipientEmail: string | null;
  variant?: "banner" | "header";
};

const STATUS_STYLES: Record<string, string> = {
  not_ready: "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]",
  ready: "border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]",
  handed_off: "border-[var(--theme-card-accent-border)] ui-surface-brand-tint dark:border-[var(--theme-card-accent-border)] dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)]",
  execution_pending: "border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]",
};

export function DocumentMailHandoffStatusComponent({
  status,
  blockers,
  recipientEmail,
  variant = "banner",
}: DocumentMailHandoffStatusProps) {
  const t = useT();
  const title = t("company.mailHandoff.title");
  const statusLabel = t(`company.mailHandoff.status.${status}`);
  const blockerLines = blockers.map((b) => t(b.i18nKey)).join("\n");
  const body = [
    statusLabel,
    recipientEmail ? `${t("company.mailHandoff.recipient")}: ${recipientEmail}` : null,
    blockerLines || null,
  ]
    .filter(Boolean)
    .join("\n");

  if (variant === "header") {
    const ready = status === "ready" || status === "handed_off";
    return (
      <BrowseHoverHint
        title={title}
        body={body}
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
            aria-label={`${title}: ${statusLabel}`}
          />
        }
      >
        {ready ? (
          <Check className="size-3.5 text-[var(--status-ok-fg)]" aria-hidden />
        ) : (
          <TriangleAlert className="size-3.5 text-[var(--status-warn-fg)]" aria-hidden />
        )}
      </BrowseHoverHint>
    );
  }

  return (
    <div className={`rounded-lg border border-[var(--shell-border-subtle)] p-3 text-sm space-y-2 ${STATUS_STYLES[status] ?? STATUS_STYLES.not_ready}`}>
      <div className="flex items-center gap-2">
        <span className="font-medium">{t("company.mailHandoff.title")}</span>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
          status === "ready"
            ? "ui-status ui-status--ok"
            : status === "handed_off"
            ? "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_32%,transparent)] dark:text-[var(--theme-badge-soft-text)]"
            : "ui-status ui-status--warn"
        }`}>
          {t(`company.mailHandoff.status.${status}`)}
        </span>
      </div>

      {recipientEmail && (
        <div className="text-xs text-[var(--shell-text-secondary)]">
          {t("company.mailHandoff.recipient")}: {recipientEmail}
        </div>
      )}

      {blockers.length > 0 && (
        <div className="space-y-1">
          {blockers.map((b) => (
            <div key={b.key} className="flex items-start gap-1.5 text-[var(--status-warn-fg)] text-xs">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>{t(b.i18nKey)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
