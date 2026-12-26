import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { listCostCenters } from "@/lib/cost-centers/list-cost-centers";
import { isValidUuid } from "@/lib/finance/plan-budget-lines-validation";
import { listPlanBudgetLinesForTenant, listDistinctPlanBudgetYearMonths } from "@/lib/finance/plan-budget-lines-service";
import { listPlanBudgetScenariosForTenant } from "@/lib/finance/plan-budget-scenarios-service";
import { FinancePlanBudgetClient } from "./FinancePlanBudgetClient";
import { parsePlanBudgetBrowseQuery } from "./_lib/plan-budget-client-query";
import { resolveOptionalMonthRangeBounds } from "@/lib/finance/finance-month-range";
import { getAiRuntimeConfig } from "@/lib/ai/ai-config";
import { finanzenLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";

export default async function FinancePlanBudgetPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams: Promise<{
    error?: string;
    saved?: string;
    updated?: string;
    deleted?: string;
    projectId?: string;
    scenarioId?: string;
    scenarioCreated?: string;
    actualMode?: string;
    bvaMode?: string;
    monthFrom?: string;
    monthTo?: string;
    month?: string;
    sort?: string;
    order?: string;
  }>;
  embeddedInHub?: boolean;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const params = await searchParams;
  if (!embeddedInHub) {
    redirect(finanzenLegacySearchToHubHref("planBudget", params));
  }
  const filterProjectId = params.projectId?.trim();
  const projectFilter =
    filterProjectId && isValidUuid(filterProjectId) ? filterProjectId : undefined;

  const translator = await getServerTranslator();
  const { t, locale } = translator;
  const aiExplainEnabled = (await getAiRuntimeConfig()).enabled;

  const [scenarios, legalEntities, projects, costCenterRows] = await Promise.all([
    listPlanBudgetScenariosForTenant(supabase, tenantId),
    supabase
      .from("hr_core_legal_entities")
      .select("id, name")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name"),
    supabase.from("projects").select("id, code, name").eq("tenant_id", tenantId).order("code"),
    listCostCenters(supabase, { locale, activeOnly: true }),
  ]);

  const defaultScenarioId = scenarios.find((s) => s.is_default)?.id ?? scenarios[0]?.id ?? "";
  const browseQuery = parsePlanBudgetBrowseQuery(params ?? {}, defaultScenarioId);
  const activeScenarioId =
    browseQuery.scenarioId && scenarios.some((s) => s.id === browseQuery.scenarioId)
      ? browseQuery.scenarioId
      : defaultScenarioId;

  const periodBounds = resolveOptionalMonthRangeBounds(
    browseQuery.monthFrom,
    browseQuery.monthTo,
  );

  const lines =
    activeScenarioId !== ""
      ? await listPlanBudgetLinesForTenant(supabase, tenantId, {
          scenarioId: activeScenarioId,
          ...(projectFilter ? { projectId: projectFilter } : {}),
          ...(periodBounds
            ? {
                periodStart: periodBounds.periodStart,
                periodEndExclusive: periodBounds.periodEndExclusive,
              }
            : {}),
        })
      : [];

  const availableMonths =
    activeScenarioId !== ""
      ? await listDistinctPlanBudgetYearMonths(supabase, tenantId, activeScenarioId)
      : [];

  const defaultYearMonth = new Date().toISOString().slice(0, 7);

  const exportQuery = new URLSearchParams();
  if (activeScenarioId) exportQuery.set("scenarioId", activeScenarioId);
  if (projectFilter) exportQuery.set("projectId", projectFilter);
  if (browseQuery.monthFrom) exportQuery.set("monthFrom", browseQuery.monthFrom);
  if (browseQuery.monthTo && browseQuery.monthTo !== browseQuery.monthFrom) {
    exportQuery.set("monthTo", browseQuery.monthTo);
  }
  if (browseQuery.sort !== "period") exportQuery.set("sort", browseQuery.sort);
  if (browseQuery.order !== "desc") exportQuery.set("order", browseQuery.order);
  const csvExportHref = `/dashboard/finance/plan-budget/export.csv?${exportQuery.toString()}`;

  const errorKey = params.error?.trim();
  const planBudgetErrPrefix = "finance.planBudget.errors.";
  const errorMessage =
    errorKey && errorKey !== ""
      ? (() => {
          const key = `${planBudgetErrPrefix}${errorKey}` as const;
          const msg = t(key);
          return msg === key ? errorKey : msg;
        })()
      : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {params.saved === "1" ? (
        <div className="mb-4 rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
          {t("finance.planBudget.flashSaved")}
        </div>
      ) : null}
      {params.updated === "1" ? (
        <div className="mb-4 rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
          {t("finance.planBudget.flashUpdated")}
        </div>
      ) : null}
      {params.deleted === "1" ? (
        <div className="mb-4 rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
          {t("finance.planBudget.flashDeleted")}
        </div>
      ) : null}
      {params.scenarioCreated === "1" ? (
        <div className="mb-4 rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
          {t("finance.planBudget.flashScenarioCreated")}
        </div>
      ) : null}
      {errorMessage ? (
        <div className="mb-4 rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
          {errorMessage}
        </div>
      ) : null}

      <FinancePlanBudgetClient
        lines={lines}
        scenarios={scenarios}
        projects={(projects.data ?? []) as { id: string; code: string | null; name: string | null }[]}
        legalEntities={(legalEntities.data ?? []) as { id: string; name: string | null }[]}
        costCenters={costCenterRows.map((c) => ({ id: c.id, code: c.code, name: c.name }))}
        browseQuery={{ ...browseQuery, scenarioId: activeScenarioId, projectId: projectFilter ?? "" }}
        defaultScenarioId={defaultScenarioId}
        defaultYearMonth={defaultYearMonth}
        availableMonths={availableMonths}
        canWrite={canWrite}
        hasScenarios={scenarios.length > 0}
        csvExportHref={csvExportHref}
        aiExplainEnabled={aiExplainEnabled}
      />
    </div>
  );
}
