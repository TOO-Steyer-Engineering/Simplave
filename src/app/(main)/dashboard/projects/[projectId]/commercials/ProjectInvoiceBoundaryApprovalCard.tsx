import Link from "next/link";
import { Routes } from "@/lib/routes";
import { financeHubNavLinkClass } from "@/lib/finance/finance-hub-nav";
import { getServerTranslator } from "@/i18n/server";
import {
  buildFinanceInvoicesListHrefForProject,
  buildFinanceInvoicesPendingApprovalListHref,
} from "@/lib/finance/finance-invoices-list-project-filter";

type Props = { projectId: string; approvalPendingCount: number };

/**
 * FPIBF1 — Explizite Grenze Finance-Ausführung vs. Projekt-Freigabe/Review (read-only, keine zweite Ausführungswahrheit).
 * FPBW2 — Zusätzlicher Deep-Link zur Finance-Rechnungsliste mit projektbezogenem Filter (Handoff, keine Ausführung in Projects).
 * FPBW3 — Sichtbarkeit ausstehender Projekt-Freigaben + Deep-Link zur gefilterten Finance-Liste (read-only in Projects).
 */
export async function ProjectInvoiceBoundaryApprovalCard({ projectId, approvalPendingCount }: Props) {
  const { t } = await getServerTranslator();

  return (
    <section className="ui-callout ui-callout-neutral" aria-labelledby="fpibf-boundary-heading">
      <h2 id="fpibf-boundary-heading" className="text-sm font-semibold ui-text-strong">
        {t("projectFinanceTracking.boundaryCallout.title")}
      </h2>
      <p className="mt-1 text-xs ui-text-secondary">{t("projectFinanceTracking.boundaryCallout.intro")}</p>
      <ul className="mt-3 list-inside list-disc space-y-1 text-sm ui-text-secondary">
        <li>{t("projectFinanceTracking.boundaryCallout.bulletFinanceExecution")}</li>
        <li>{t("projectFinanceTracking.boundaryCallout.bulletProjectApproval")}</li>
        <li>{t("projectFinanceTracking.boundaryCallout.bulletReviewHere")}</li>
      </ul>
      <p className="mt-3 text-xs ui-text-muted">{t("projectFinanceTracking.boundaryCallout.delegateLimit")}</p>
      {approvalPendingCount > 0 ? (
        <div className="ui-hint ui-hint-warning mt-3 text-sm" role="status">
          <p className="font-medium">{t("projectFinanceTracking.boundaryCallout.pendingApprovalHighlight", { count: approvalPendingCount })}</p>
          <p className="mt-1 text-xs">{t("projectFinanceTracking.boundaryCallout.pendingApprovalHighlightNote")}</p>
          <p className="mt-2">
            <Link href={buildFinanceInvoicesPendingApprovalListHref(projectId)} className={financeHubNavLinkClass}>
              {t("projectFinanceTracking.boundaryCallout.ctaPendingApprovalsInFinance")}
            </Link>
          </p>
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={buildFinanceInvoicesListHrefForProject(projectId)} className={financeHubNavLinkClass}>
          {t("projectFinanceTracking.boundaryCallout.ctaFinanceInvoicesThisProject")}
        </Link>
        <Link href={Routes.finance.invoices} className={financeHubNavLinkClass}>
          {t("projectFinanceTracking.boundaryCallout.ctaFinanceInvoicesAll")}
        </Link>
      </div>
      <p className="mt-2 text-xs ui-text-muted">{t("projectFinanceTracking.boundaryCallout.anchorNote")}</p>
    </section>
  );
}
