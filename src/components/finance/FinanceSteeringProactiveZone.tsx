"use client";

import { useMemo, type ReactNode } from "react";
import { FinanceCollapsiblePanel } from "@/components/finance/FinanceCollapsiblePanel";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { useT } from "@/i18n/useT";
import type { FinancePanelId } from "@/lib/finance/finance-panel-prefs";
import type { FinanceSteeringProactiveSignal } from "@/lib/finance/finance-steering-alert-rules";

export type FinanceSteeringProactiveZoneLabels = {
  zoneTitle: string;
  zoneIntro: string;
  toggleSection: string;
  signalsHeading: string;
  emptySignals: string;
  watchlistsManagedBelow?: string;
  severityInfo: string;
  severityAttention: string;
  severityCritical: string;
  severityInfoHint: string;
  severityAttentionHint: string;
  severityCriticalHint: string;
  trustHeading: string;
};

function severityClass(sev: FinanceSteeringProactiveSignal["severity"], quiet: boolean): string {
  if (quiet) {
    return "border-border bg-transparent";
  }
  if (sev === "critical") {
    return "border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]/90";
  }
  if (sev === "attention") {
    return "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/80";
  }
  return "border-border bg-muted/40";
}

function severityLabel(
  sev: FinanceSteeringProactiveSignal["severity"],
  labels: FinanceSteeringProactiveZoneLabels
): string {
  if (sev === "critical") return labels.severityCritical;
  if (sev === "attention") return labels.severityAttention;
  return labels.severityInfo;
}

function severityTitle(
  sev: FinanceSteeringProactiveSignal["severity"],
  labels: FinanceSteeringProactiveZoneLabels
): string {
  if (sev === "critical") return labels.severityCriticalHint;
  if (sev === "attention") return labels.severityAttentionHint;
  return labels.severityInfoHint;
}

export function FinanceSteeringProactiveZone({
  variant,
  panelId,
  savedOpen,
  signals,
  labels,
  footerSlot,
  flat = false,
}: {
  variant: "dashboard" | "steering";
  panelId: FinancePanelId;
  savedOpen?: boolean | null;
  signals: readonly FinanceSteeringProactiveSignal[];
  labels: FinanceSteeringProactiveZoneLabels;
  footerSlot?: ReactNode;
  /** Dialog/modal: no nested collapsible chrome. */
  flat?: boolean;
}) {
  const t = useT();
  const regionId =
    variant === "dashboard" ? "finance-proactive-dashboard" : "finance-proactive-steering";

  const defaultOpen = useMemo(
    () => signals.length > 0 || (variant === "steering" && Boolean(footerSlot)),
    [footerSlot, signals.length, variant]
  );

  const inner = (
      <div className="space-y-3">
        <div>
          {flat ? null : (
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {labels.signalsHeading}
            </h3>
          )}
          {signals.length === 0 ? (
            <p className="mt-1 text-xs text-muted-foreground" role="status" aria-live="polite">
              {labels.emptySignals}
            </p>
          ) : (
            <ul className={flat ? "space-y-2" : "mt-2 space-y-2"} aria-label={labels.signalsHeading}>
              {signals.map((s) => (
                <li
                  key={`${s.ruleId}-${s.titleKey}`}
                  className={`rounded-[5px] border px-3 py-2 text-xs ${severityClass(s.severity, flat)}`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{t(s.titleKey)}</span>
                    <span
                      className="rounded-[3px] border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                      title={severityTitle(s.severity, labels)}
                    >
                      {severityLabel(s.severity, labels)}
                    </span>
                  </div>
                  <p className="mt-1 text-foreground/90">{t(s.bodyKey, s.bodyParams)}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    <span className="font-medium">{labels.trustHeading}</span>{" "}
                    {s.trustLineKeys.map((k) => t(k)).join(" · ")}
                  </p>
                  {s.actionHref && s.actionLabelKey ? (
                    <a
                      href={s.actionHref}
                      className={shellInlineLinkClasses("mt-2 inline-block text-xs font-medium")}
                    >
                      {t(s.actionLabelKey)}
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        {variant === "steering" && footerSlot ? (
          <div className="border-t border-border pt-3">
            {labels.watchlistsManagedBelow ? (
              <p className="mb-2 text-[10px] text-muted-foreground">{labels.watchlistsManagedBelow}</p>
            ) : null}
            {footerSlot}
          </div>
        ) : null}
      </div>
  );

  if (flat) {
    return <div>{inner}</div>;
  }

  return (
    <FinanceCollapsiblePanel
      panelId={panelId}
      regionId={regionId}
      title={labels.zoneTitle}
      intro={labels.zoneIntro}
      toggleLabel={labels.toggleSection}
      defaultOpen={defaultOpen}
      savedOpen={savedOpen}
      badgeCount={signals.length}
      badgeAriaLabel={labels.signalsHeading}
    >
      {inner}
    </FinanceCollapsiblePanel>
  );
}
