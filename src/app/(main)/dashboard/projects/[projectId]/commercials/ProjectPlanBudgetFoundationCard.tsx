import Link from "next/link";
import { createClient } from "@/lib/database/server";
import { financeHubNavLinkClass } from "@/lib/finance/finance-hub-nav";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import { aggregatePlanBudgetByProject } from "@/lib/finance/plan-budget-lines-service";
import { getDefaultPlanBudgetScenarioId } from "@/lib/finance/plan-budget-scenarios-service";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";

type Props = { tenantId: string; projectId: string };

/**
 * FPBF1 — Read-only Projects-Hook: Summe kanonischer Plan-/Budget-Zeilen aus Finance (kein Write in Projects).
 */
export async function ProjectPlanBudgetFoundationCard({ tenantId, projectId }: Props) {
  const supabase = await createClient();
  const [{ t }, regionalSettings, defaultScenarioId] = await Promise.all([
    getServerTranslator(),
    loadEffectiveRegionalSettings(supabase, tenantId),
    getDefaultPlanBudgetScenarioId(supabase, tenantId),
  ]);
  const sums =
    defaultScenarioId != null
      ? await aggregatePlanBudgetByProject(supabase, tenantId, projectId, defaultScenarioId)
      : [];
  const fmt = regionalFormatters(regionalSettings);
  const href =
    defaultScenarioId != null
      ? `${Routes.finance.planBudget}?projectId=${encodeURIComponent(projectId)}&scenarioId=${encodeURIComponent(defaultScenarioId)}`
      : `${Routes.finance.planBudget}?projectId=${encodeURIComponent(projectId)}`;

  return (
    <section className="ui-callout ui-callout-neutral">
      <h2 className="text-sm font-semibold ui-text-strong">
        {t("projectCommercials.planBudgetFoundationTitle")}
      </h2>
      <p className="mt-1 text-xs ui-text-secondary">{t("projectCommercials.planBudgetFoundationIntro")}</p>
      {sums.length === 0 ? (
        <p className="mt-3 text-sm ui-text-muted">{t("projectCommercials.planBudgetFoundationEmpty")}</p>
      ) : (
        <ul className="mt-3 space-y-1 text-sm ui-text-secondary">
          {sums.map((s) => (
            <li key={s.currency_code}>
              {t("projectCommercials.planBudgetFoundationSumRow", {
                currency: s.currency_code,
                amount: fmt.currency(Number(s.sum_minor), s.currency_code),
              })}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3">
        <Link href={href} className={financeHubNavLinkClass}>
          {t("projectCommercials.planBudgetFoundationLink")}
        </Link>
      </div>
    </section>
  );
}
