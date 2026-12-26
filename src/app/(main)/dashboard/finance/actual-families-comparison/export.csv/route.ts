import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { isValidUuid } from "@/lib/finance/plan-budget-lines-validation";
import { loadActualFamiliesDetailRows } from "@/lib/finance/actual-families-detail-rows";
import { listPlanBudgetScenariosForTenant } from "@/lib/finance/plan-budget-scenarios-service";
import { resolveLegalEntityId } from "@/lib/finance/resolve-default-legal-entity-id";
import { toCsv } from "@/lib/hr/employeeRegistry";
import { getServerTranslator } from "@/i18n/server";
import { parseActualFamiliesBrowseQuery } from "../_lib/actual-families-client-query";

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

function vendorLabel(v: { vendor_number: string | null; name: string | null; id: string }) {
  return [v.vendor_number, v.name].filter(Boolean).join(" · ") || v.id;
}

function employeeLabel(e: { first_name: string | null; last_name: string | null; id: string }) {
  return [e.first_name, e.last_name].filter(Boolean).join(" ") || e.id;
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
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const excelDe = searchParams.get("format") === "excel-de";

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
  const parsed = parseActualFamiliesBrowseQuery(
    Object.fromEntries(searchParams.entries()),
    defaultMonth,
    defaultScenarioId,
  );
  const legalEntityId = resolveLegalEntityId(parsed.legalEntityId, legalEntityRows);
  const activeScenarioId =
    parsed.scenarioId && scenarios.some((s) => s.id === parsed.scenarioId)
      ? parsed.scenarioId
      : defaultScenarioId;

  if (
    !isValidUuid(legalEntityId) ||
    !/^(\d{4})-(\d{2})$/.test(parsed.month) ||
    activeScenarioId === ""
  ) {
    return new Response("Missing or invalid filters (month, legalEntityId, scenarioId)", {
      status: 400,
    });
  }

  const projectRows = (projects.data ?? []) as { id: string; code: string | null; name: string | null }[];
  const vendorRows = (vendorsRes.data ?? []) as {
    id: string;
    name: string | null;
    vendor_number: string | null;
  }[];
  const employeeRows = (employeesRes.data ?? []) as {
    id: string;
    first_name: string | null;
    last_name: string | null;
  }[];

  const vendorLabelMap = new Map(vendorRows.map((v) => [v.id, vendorLabel(v)]));
  const employeeLabelMap = new Map(employeeRows.map((e) => [e.id, employeeLabel(e)]));

  const rows = await loadActualFamiliesDetailRows(
    supabase,
    {
      tenantId,
      yearMonth: parsed.month,
      yearMonthEnd: parsed.monthTo,
      legalEntityId,
      projectId: parsed.projectId || null,
      scenarioId: activeScenarioId,
      vendorId: parsed.vendorId || null,
      employeeId: parsed.employeeId || null,
    },
    projectRows,
    {},
    vendorLabelMap,
    employeeLabelMap,
  );

  const header = [
    "project",
    "currency_code",
    "vendor",
    "employee",
    "plan_minor",
    "invoice_pipeline_minor",
    "invoice_issued_actual_minor",
    "cash_payment_actual_minor",
    "vendor_ap_cost_actual_minor",
    "employee_payment_run_actual_minor",
  ];

  const body = rows.map((r) => [
    str(r.project_label),
    str(r.currency_code),
    str(r.vendor_label),
    str(r.employee_label),
    str(r.plan_minor),
    str(r.invoice_pipeline_minor),
    str(r.invoice_issued_actual_minor),
    str(r.cash_payment_actual_minor),
    str(r.vendor_ap_cost_actual_minor),
    str(r.employee_payment_run_actual_minor),
  ]);

  const csv = toCsv([header, ...body], excelDe ? ";" : ",");
  const filename =
    parsed.monthTo !== parsed.month
      ? `actual-families-comparison-${parsed.month}-${parsed.monthTo}.csv`
      : `actual-families-comparison-${parsed.month}.csv`;
  const payload = excelDe ? `\uFEFF${csv}` : csv;

  return new Response(payload, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
