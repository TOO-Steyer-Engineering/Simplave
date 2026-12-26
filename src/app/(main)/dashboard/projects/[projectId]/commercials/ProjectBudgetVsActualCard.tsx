import Link from "next/link";
import { createClient } from "@/lib/database/server";
import { financeHubNavLinkClass } from "@/lib/finance/finance-hub-nav";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import { loadProjectBudgetVsActualRollup } from "@/lib/finance/budget-vs-actual-service";
import { getDefaultPlanBudgetScenarioId } from "@/lib/finance/plan-budget-scenarios-service";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";

type Props = { tenantId: string; projectId: string };

/**
 * FBAS1 — Read-only Projekt-Rollup (Plan vs. Rechnungsumsatz); volle LE-Logik in Finance.
 */
export async function ProjectBudgetVsActualCard({ tenantId, projectId }: Props) {
  const supabase = await createClient();
  const yearMonth = new Date().toISOString().slice(0, 7);
  const [{ t }, regionalSettings, defaultScenarioId] = await Promise.all([
    getServerTranslator(),
    loadEffectiveRegionalSettings(supabase, tenantId),
    getDefaultPlanBudgetScenarioId(supabase, tenantId),
  ]);
  const rollup =
    defaultScenarioId != null
      ? await loadProjectBudgetVsActualRollup(supabase, tenantId, projectId, yearMonth, defaultScenarioId)
      : null;
  const fmt = regionalFormatters(regionalSettings);
  const scenarioQs =
    defaultScenarioId != null ? `&scenarioId=${encodeURIComponent(defaultScenarioId)}` : "";
  const hrefFinance = `${Routes.finance.budgetVsActual}?month=${encodeURIComponent(yearMonth)}&projectId=${encodeURIComponent(projectId)}${scenarioQs}`;

  if (!rollup || rollup.rows.length === 0) {
    return (
      <section className="rounded-xl border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]/60 p-4">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="rounded-[3px] bg-[var(--status-ok)]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--status-ok-fg)]">
            {t("projectCommercials.strandABadge")}
          </span>
          <p className="text-xs text-[var(--shell-text-secondary)]">{t("projectCommercials.strandACardStrapline")}</p>
        </div>
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">{t("projectCommercials.budgetVsActualCardTitle")}</h2>
        <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{t("projectCommercials.budgetVsActualCardIntro")}</p>
        <p className="mt-3 text-sm text-[var(--shell-text-muted)]">{t("projectCommercials.budgetVsActualCardEmpty")}</p>
        <div className="mt-3">
          <Link href={hrefFinance} className={financeHubNavLinkClass}>
            {t("projectCommercials.budgetVsActualCardOpenFinance")}
          </Link>
        </div>
      </section>
    );
  }

  const hasNumbers = rollup.rows.some((r) => r.plan_minor !== BigInt(0) || r.actual_minor !== BigInt(0));

  return (
    <section className="rounded-xl border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]/60 p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="rounded-[3px] bg-[var(--status-ok)]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--status-ok-fg)]">
          {t("projectCommercials.strandABadge")}
        </span>
        <p className="text-xs text-[var(--shell-text-secondary)]">{t("projectCommercials.strandACardStrapline")}</p>
      </div>
      <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">{t("projectCommercials.budgetVsActualCardTitle")}</h2>
      <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{t("projectCommercials.budgetVsActualCardIntro")}</p>
      {hasNumbers ? (
        <ul className="mt-3 space-y-1 text-sm">
          {rollup.rows.map((r) => (
            <li key={r.currency_code}>
              <span className="font-medium">{r.currency_code}</span>: {t("projectCommercials.budgetVsActualCardLine", {
                plan: fmt.currency(Number(r.plan_minor), r.currency_code),
                actual: fmt.currency(Number(r.actual_minor), r.currency_code),
                var: fmt.currency(Number(r.variance_minor), r.currency_code),
              })}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-[var(--shell-text-muted)]">{t("projectCommercials.budgetVsActualCardEmpty")}</p>
      )}
      <div className="mt-3">
        <Link href={hrefFinance} className={financeHubNavLinkClass}>
          {t("projectCommercials.budgetVsActualCardOpenFinance")}
        </Link>
      </div>
    </section>
  );
}
