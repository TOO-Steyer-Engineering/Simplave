import Link from "next/link";
import type { ApLiabilitiesSteeringProcessAmount } from "@/lib/finance/ap-liabilities-steering-service";
import { CentralSteeringModuleShell } from "@/components/finance/CentralSteeringModuleShell";
import { FinanceBoundaryCallout } from "@/components/finance/FinanceBoundaryCallout";
import {
  OVERVIEW_COLUMN_FOOTER_CLASS,
  OVERVIEW_KPI_CARD_CLASS,
  OVERVIEW_KPI_COUNT_CLASS,
  OVERVIEW_KPI_LABEL_CLASS,
  OVERVIEW_KPI_VALUE_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";

type Labels = {
  /** Modulrolle: planned — Prozessfenster, kein Balkendiagramm wie executed */
  moduleRole: string;
  sectionTitle: string;
  sectionSubtitle: string;
  scopeHint: string;
  boundaryTitle: string;
  boundaryBody: string;
  kpiSum: string;
  kpiRows: string;
  anchorLabel: string;
  notForecastNote: string;
  drilldownHeading: string;
  drilldownNote: string;
  drilldownRuns: string;
  drilldownReporting: string;
};

type Props = {
  planned: ApLiabilitiesSteeringProcessAmount;
  processWindowLabel: string;
  labels: Labels;
  formatCurrency: (amountMinor: number, currencyCode: string) => string;
  hrefs: {
    vendorRuns: string;
    vendorReporting: string;
  };
  /** `compact`: KPI-Kachel + Links in Stretch-Modul (Executive / Trend-Vollseite). */
  variant?: "full" | "compact";
};

/**
 * Geplanter Outflow im Prozessfenster — getrennt von der ausgeführten Outflow-Balken-Serie (created_at vs. executed_at).
 * Kein gemeinsames Chart mit executed_outflow; keine zweite zentrale Balken-Serie.
 */
export function FinanceTrendPlannedOutflowSection({
  planned,
  processWindowLabel,
  labels,
  formatCurrency,
  hrefs,
  variant = "full",
}: Props) {
  const scopeParts = [labels.scopeHint, `${processWindowLabel}.`].filter(Boolean).join(" ");

  if (variant === "compact") {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className={OVERVIEW_KPI_CARD_CLASS}>
          <span className={OVERVIEW_KPI_LABEL_CLASS}>{labels.kpiSum}</span>
          <p className={OVERVIEW_KPI_VALUE_CLASS}>{formatCurrency(planned.sumMinor, planned.currencyCode)}</p>
          <p className={OVERVIEW_KPI_COUNT_CLASS}>
            {labels.kpiRows}: {planned.rowCount}
          </p>
          <p className="text-xs text-muted-foreground">{labels.anchorLabel}</p>
        </div>
        <div className={OVERVIEW_COLUMN_FOOTER_CLASS}>
          <div className="flex flex-wrap gap-3">
            <Link href={hrefs.vendorRuns} className={shellInlineLinkClasses("text-sm")}>
              {labels.drilldownRuns}
            </Link>
            <Link href={hrefs.vendorReporting} className={shellInlineLinkClasses("text-sm")}>
              {labels.drilldownReporting}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p
        className="text-[10px] font-semibold uppercase tracking-wide text-[var(--status-warn-fg)]"
        aria-label={labels.moduleRole}
      >
        {labels.moduleRole}
      </p>
      <CentralSteeringModuleShell
        variant="movement"
        title={labels.sectionTitle}
        description={labels.sectionSubtitle}
        scopeHint={scopeParts}
        scopeHintTone="warning"
      >
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/80 p-4">
          <p className="text-xs font-medium text-[var(--shell-text-muted)]">{labels.kpiSum}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--shell-text-primary)]">
            {formatCurrency(planned.sumMinor, planned.currencyCode)}
          </p>
          <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">
            {labels.kpiRows}: {planned.rowCount}
          </p>
          <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{labels.anchorLabel}</p>
          <p className="mt-2 text-xs text-[var(--shell-text-muted)]">{labels.notForecastNote}</p>
        </div>
      </CentralSteeringModuleShell>

      <FinanceBoundaryCallout variant="boundary">
        <p className="font-medium">{labels.boundaryTitle}</p>
        <p className="mt-1 opacity-95">{labels.boundaryBody}</p>
      </FinanceBoundaryCallout>

      <div className="space-y-2 border-t border-[var(--shell-border-subtle)] pt-4">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.drilldownHeading}</h3>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link
            href={hrefs.vendorRuns}
            className="ui-link font-medium"
          >
            {labels.drilldownRuns}
          </Link>
          <Link
            href={hrefs.vendorReporting}
            className="ui-link font-medium"
          >
            {labels.drilldownReporting}
          </Link>
        </div>
        <p className="text-xs leading-relaxed text-[var(--shell-text-secondary)]">{labels.drilldownNote}</p>
      </div>
    </div>
  );
}
