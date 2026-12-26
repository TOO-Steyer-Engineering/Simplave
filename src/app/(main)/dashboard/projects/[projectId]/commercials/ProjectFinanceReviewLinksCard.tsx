import Link from "next/link";
import { Routes } from "@/lib/routes";
import { financeHubNavLinkClass } from "@/lib/finance/finance-hub-nav";
import { getDefaultPlanBudgetScenarioId } from "@/lib/finance/plan-budget-scenarios-service";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";

type Props = { tenantId: string; projectId: string };

/**
 * FROAD1 Package C — Read-only Finance-Einstiege (Plan, BvA, Ist-Familien-Vergleich) ohne Projects-Ausführungswahrheit.
 */
export async function ProjectFinanceReviewLinksCard({ tenantId, projectId }: Props) {
  const supabase = await createClient();
  const [{ t }, defaultScenarioId] = await Promise.all([
    getServerTranslator(),
    getDefaultPlanBudgetScenarioId(supabase, tenantId),
  ]);
  const yearMonth = new Date().toISOString().slice(0, 7);
  const qs = new URLSearchParams();
  qs.set("month", yearMonth);
  qs.set("projectId", projectId);
  if (defaultScenarioId) qs.set("scenarioId", defaultScenarioId);
  const qstr = qs.toString();

  return (
    <section className="ui-callout ui-callout-indigo">
      <h2 className="text-sm font-semibold ui-text-strong">
        {t("projectCommercials.financeReviewCardTitle")}
      </h2>
      <p className="mt-1 text-xs ui-text-secondary">{t("projectCommercials.financeReviewCardIntro")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link className={financeHubNavLinkClass} href={`${Routes.finance.planBudget}?${qstr}`}>
          {t("projectCommercials.financeReviewLinkPlan")}
        </Link>
        <Link className={financeHubNavLinkClass} href={`${Routes.finance.budgetVsActual}?${qstr}`}>
          {t("projectCommercials.financeReviewLinkBvA")}
        </Link>
        <Link className={financeHubNavLinkClass} href={`${Routes.finance.actualFamiliesComparison}?${qstr}`}>
          {t("projectCommercials.financeReviewLinkActualFamilies")}
        </Link>
      </div>
      <p className="mt-3 text-xs leading-relaxed ui-text-muted">{t("projectCommercials.financeReviewBoundaryNote")}</p>
    </section>
  );
}
