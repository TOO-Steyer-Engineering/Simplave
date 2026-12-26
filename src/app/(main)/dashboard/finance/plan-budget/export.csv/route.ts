import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { isValidUuid } from "@/lib/finance/plan-budget-lines-validation";
import { resolveOptionalMonthRangeBounds } from "@/lib/finance/finance-month-range";
import { listPlanBudgetLinesForTenant } from "@/lib/finance/plan-budget-lines-service";
import { listPlanBudgetScenariosForTenant } from "@/lib/finance/plan-budget-scenarios-service";
import { toCsv } from "@/lib/hr/employeeRegistry";
import {
  parsePlanBudgetBrowseQuery,
  sortPlanBudgetRows,
} from "../_lib/plan-budget-client-query";

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const forbidden = await requireAnyPermissionOr403(supabase, [
    "finance.read",
    "finance.write",
    "finance.manage",
  ]);
  if (forbidden) return forbidden;

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) return new Response("Forbidden: no tenant", { status: 403 });

  const { searchParams } = new URL(request.url);
  const excelDe = searchParams.get("format") === "excel-de";

  const scenarios = await listPlanBudgetScenariosForTenant(supabase, tenantId);
  const defaultScenarioId = scenarios.find((s) => s.is_default)?.id ?? scenarios[0]?.id ?? "";
  const parsed = parsePlanBudgetBrowseQuery(
    Object.fromEntries(searchParams.entries()),
    defaultScenarioId,
  );
  const activeScenarioId =
    parsed.scenarioId && scenarios.some((s) => s.id === parsed.scenarioId)
      ? parsed.scenarioId
      : defaultScenarioId;

  if (activeScenarioId === "") {
    return new Response("No plan scenario configured", { status: 400 });
  }

  const projectFilter =
    parsed.projectId && isValidUuid(parsed.projectId) ? parsed.projectId : undefined;

  const periodBounds = resolveOptionalMonthRangeBounds(parsed.monthFrom, parsed.monthTo);

  const lines = await listPlanBudgetLinesForTenant(supabase, tenantId, {
    scenarioId: activeScenarioId,
    ...(projectFilter ? { projectId: projectFilter } : {}),
    ...(periodBounds
      ? {
          periodStart: periodBounds.periodStart,
          periodEndExclusive: periodBounds.periodEndExclusive,
        }
      : {}),
  });

  const rows = sortPlanBudgetRows(lines, parsed.sort, parsed.order);

  const header = [
    "scenario",
    "period",
    "legal_entity",
    "project",
    "cost_center",
    "currency_code",
    "plan_amount_minor",
    "remark",
  ];

  const body = rows.map((r) => [
    str(r.scenario_name ?? r.scenario_id),
    str(r.period_start),
    str(r.legal_entity_name ?? r.legal_entity_id),
    str(r.project_label ?? ""),
    str(r.cost_center_label ?? ""),
    str(r.currency_code),
    str(r.plan_amount_minor),
    str(r.notes ?? ""),
  ]);

  const csv = toCsv([header, ...body], excelDe ? ";" : ",");
  const payload = excelDe ? `\uFEFF${csv}` : csv;

  return new Response(payload, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="plan-budget-${activeScenarioId.slice(0, 8)}.csv"`,
    },
  });
}
