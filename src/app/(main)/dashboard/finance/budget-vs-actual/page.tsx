import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { isValidUuid } from "@/lib/finance/plan-budget-lines-validation";
import { loadBudgetVsActualDetailRows } from "@/lib/finance/budget-vs-actual-detail-rows";
import { loadBudgetVsActualComparison } from "@/lib/finance/budget-vs-actual-service";
import {
  filterOptionsByIds,
  loadActualFamiliesScopeFilterIds,
} from "@/lib/finance/actual-families-scope-filter-options";
import { listPlanBudgetScenariosForTenant } from "@/lib/finance/plan-budget-scenarios-service";
import { listDistinctPlanBudgetYearMonths } from "@/lib/finance/plan-budget-lines-service";
import { resolveLegalEntityId } from "@/lib/finance/resolve-default-legal-entity-id";
import { Routes } from "@/lib/routes";
import { getServerTranslator } from "@/i18n/server";
import { FinanceBudgetVsActualClient } from "./FinanceBudgetVsActualClient";
import { getAiRuntimeConfig } from "@/lib/ai/ai-config";
import {
  bvaActualModeToService,
  parseBudgetVsActualBrowseQuery,
} from "./_lib/budget-vs-actual-client-query";

function vendorLabel(v: { vendor_number: string | null; name: string | null; id: string }) {
  return [v.vendor_number, v.name].filter(Boolean).join(" · ") || v.id;
}

function employeeLabel(e: { first_name: string | null; last_name: string | null; id: string }) {
  return [e.first_name, e.last_name].filter(Boolean).join(" ") || e.id;
}

export default async function FinanceBudgetVsActualPage({
  searchParams,
}: {
  searchParams: Promise<{
    month?: string;
    monthTo?: string;
    legalEntityId?: string;
    projectId?: string;
    scenarioId?: string;
    actualMode?: string;
    vendorId?: string;
    employeeId?: string;
  }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const [{ t }, params, aiExplainEnabled] = await Promise.all([
    getServerTranslator(),
    searchParams,
    getAiRuntimeConfig().then((config) => config.enabled),
  ]);
  const defaultMonth = new Date().toISOString().slice(0, 7);

  const [scenarios, legalEntities, projects, vendorsRes, employeesRes] = await Promise.all([
    listPlanBudgetScenariosForTenant(supabase, tenantId),
    supabase
      .from("hr_core_legal_entities")
      .select("id, name")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name"),
    supabase.from("projects").select("id, code, name").eq("tenant_id", tenantId).order("code"),
    supabase
      .schema("finance")
      .from("vendors")
      .select("id, name, vendor_number")
      .eq("tenant_id", tenantId)
      .order("name")
      .limit(500),
    supabase
      .from("hr_core_employees")
      .select("id, first_name, last_name")
      .eq("tenant_id", tenantId)
      .order("last_name", { ascending: true })
      .limit(500),
  ]);

  const defaultScenarioId = scenarios.find((s) => s.is_default)?.id ?? scenarios[0]?.id ?? "";
  const legalEntityRows = (legalEntities.data ?? []) as { id: string; name: string | null }[];
  const parsedQuery = parseBudgetVsActualBrowseQuery(params ?? {}, defaultMonth, defaultScenarioId);
  const legalEntityId = resolveLegalEntityId(parsedQuery.legalEntityId, legalEntityRows);

  if (!parsedQuery.legalEntityId && legalEntityId) {
    const q = new URLSearchParams();
    if (parsedQuery.month !== defaultMonth) q.set("month", parsedQuery.month);
    if (parsedQuery.monthTo !== parsedQuery.month) q.set("monthTo", parsedQuery.monthTo);
    q.set("legalEntityId", legalEntityId);
    if (parsedQuery.projectId) q.set("projectId", parsedQuery.projectId);
    if (parsedQuery.scenarioId && parsedQuery.scenarioId !== defaultScenarioId) {
      q.set("scenarioId", parsedQuery.scenarioId);
    }
    if (parsedQuery.actualMode !== "invoice") q.set("actualMode", parsedQuery.actualMode);
    if (parsedQuery.vendorId) q.set("vendorId", parsedQuery.vendorId);
    if (parsedQuery.employeeId) q.set("employeeId", parsedQuery.employeeId);
    redirect(`${Routes.finance.budgetVsActual}?${q}`);
  }

  const browseQuery = { ...parsedQuery, legalEntityId };
  const activeScenarioId =
    browseQuery.scenarioId && scenarios.some((s) => s.id === browseQuery.scenarioId)
      ? browseQuery.scenarioId
      : defaultScenarioId;

  const actualMode = bvaActualModeToService(browseQuery.actualMode);
  const isCashMode = actualMode === "cash_payment";
  const isVendorApMode = actualMode === "vendor_ap_cost";
  const isFeprMode = actualMode === "employee_payment_run";

  const projectId = browseQuery.projectId || undefined;
  const vendorId = browseQuery.vendorId || undefined;
  const employeeId = browseQuery.employeeId || undefined;

  const canRun =
    isValidUuid(browseQuery.legalEntityId) &&
    /^(\d{4})-(\d{2})$/.test(browseQuery.month) &&
    activeScenarioId !== "";

  const availableMonths =
    activeScenarioId !== ""
      ? await listDistinctPlanBudgetYearMonths(supabase, tenantId, activeScenarioId)
      : [];

  const projectRowsAll = (projects.data ?? []) as { id: string; code: string | null; name: string | null }[];
  const vendorRowsAll = (vendorsRes.data ?? []) as {
    id: string;
    name: string | null;
    vendor_number: string | null;
  }[];
  const employeeRowsAll = (employeesRes.data ?? []) as {
    id: string;
    first_name: string | null;
    last_name: string | null;
  }[];

  const vendorLabelMap = new Map(vendorRowsAll.map((v) => [v.id, vendorLabel(v)]));
  const employeeLabelMap = new Map(employeeRowsAll.map((e) => [e.id, employeeLabel(e)]));

  const baseFilters = {
    tenantId,
    yearMonth: browseQuery.month,
    yearMonthEnd: browseQuery.monthTo !== browseQuery.month ? browseQuery.monthTo : null,
    legalEntityId: browseQuery.legalEntityId,
    projectId: projectId ?? null,
    scenarioId: activeScenarioId,
    actualMode,
    vendorId: vendorId ?? null,
    employeeId: employeeId ?? null,
  };

  const scopeFilterIds = canRun
    ? await loadActualFamiliesScopeFilterIds(supabase, {
        tenantId,
        yearMonth: browseQuery.month,
        yearMonthEnd: browseQuery.monthTo !== browseQuery.month ? browseQuery.monthTo : null,
        legalEntityId: browseQuery.legalEntityId,
        projectId: projectId ?? null,
        scenarioId: activeScenarioId,
        vendorId: null,
        employeeId: null,
      })
    : { projectIds: [], vendorIds: [], employeeIds: [] };

  const projectRows = filterOptionsByIds(projectRowsAll, scopeFilterIds.projectIds, projectId).sort(
    (a, b) => (a.code ?? a.name ?? a.id).localeCompare(b.code ?? b.name ?? b.id, undefined, {
      sensitivity: "base",
    }),
  );
  const vendorRows = filterOptionsByIds(vendorRowsAll, scopeFilterIds.vendorIds, vendorId).sort(
    (a, b) => (a.name ?? a.vendor_number ?? a.id).localeCompare(b.name ?? b.vendor_number ?? b.id, undefined, {
      sensitivity: "base",
    }),
  );
  const employeeRows = filterOptionsByIds(
    employeeRowsAll,
    scopeFilterIds.employeeIds,
    employeeId,
  ).sort((a, b) =>
    employeeLabel(a).localeCompare(employeeLabel(b), undefined, { sensitivity: "base" }),
  );

  const detailRows = canRun
    ? await loadBudgetVsActualDetailRows(
        supabase,
        baseFilters,
        projectRowsAll,
        {
          allVendors: t("finance.actualFamiliesComparison.scopeAllVendors"),
          allEmployees: t("finance.actualFamiliesComparison.scopeAllEmployees"),
        },
        vendorLabelMap,
        employeeLabelMap,
      )
    : [];

  const comparison = canRun
    ? await loadBudgetVsActualComparison(supabase, baseFilters)
    : null;

  const hasRows = detailRows.length > 0;
  const noLocationsForActual =
    comparison && comparison.actualUsesLocationBridge && comparison.locationCount === 0;

  const exportQuery = new URLSearchParams();
  exportQuery.set("month", browseQuery.month);
  if (browseQuery.monthTo !== browseQuery.month) exportQuery.set("monthTo", browseQuery.monthTo);
  exportQuery.set("legalEntityId", browseQuery.legalEntityId);
  if (browseQuery.projectId) exportQuery.set("projectId", browseQuery.projectId);
  if (activeScenarioId) exportQuery.set("scenarioId", activeScenarioId);
  if (browseQuery.actualMode !== "invoice") exportQuery.set("actualMode", browseQuery.actualMode);
  if (browseQuery.vendorId) exportQuery.set("vendorId", browseQuery.vendorId);
  if (browseQuery.employeeId) exportQuery.set("employeeId", browseQuery.employeeId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <FinanceBudgetVsActualClient
        rows={detailRows}
        scenarios={scenarios}
        projects={projectRows}
        legalEntities={(legalEntities.data ?? []) as { id: string; name: string | null }[]}
        vendors={vendorRows}
        employees={employeeRows}
        browseQuery={{
          ...browseQuery,
          scenarioId: activeScenarioId,
        }}
        defaultScenarioId={defaultScenarioId}
        defaultMonth={defaultMonth}
        availableMonths={availableMonths}
        canRun={canRun}
        hasRows={hasRows}
        hasScenarios={scenarios.length > 0}
        noLocationsForActual={Boolean(noLocationsForActual)}
        periodStart={comparison?.period_start ?? null}
        periodEndExclusive={comparison?.period_end_exclusive ?? null}
        isCashMode={isCashMode}
        isVendorApMode={isVendorApMode}
        isFeprMode={isFeprMode}
        csvExportHref={`${Routes.finance.budgetVsActual}/export.csv?${exportQuery.toString()}`}
        aiExplainEnabled={aiExplainEnabled}
      />
    </div>
  );
}
