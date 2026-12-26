import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import {
  listEmployeePaymentRunsWithItems,
} from "@/lib/finance/employee-payment-run-read-model";
import { resolveFepr3ActionErrorMessage } from "@/lib/finance/employee-payment-run-fepr3-ui";
import {
  hasActiveEmployeePaymentRunListFilters,
  parseEmployeePaymentRunListFilters,
  validateEmployeePaymentRunListFilters,
} from "@/lib/finance/employee-payment-run-list-filters";
import { buildEmployeePaymentRunListSummary } from "@/lib/finance/employee-payment-run-reporting";
import { EmployeePaymentRunsClient } from "./EmployeePaymentRunsClient";

export default async function EmployeePaymentRunsListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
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

  const sp = await searchParams;
  const parsed = parseEmployeePaymentRunListFilters(sp);
  const validated = validateEmployeePaymentRunListFilters(parsed);
  const filtersToUse =
    validated.ok && hasActiveEmployeePaymentRunListFilters(parsed) ? parsed : undefined;
  const filterErrKey = validated.ok ? null : validated.errorKey;

  const [{ t }, runData, canWrite, legalEntitiesRes, employeesRes] = await Promise.all([
    getServerTranslator(),
    listEmployeePaymentRunsWithItems(supabase, tenantId, filtersToUse),
    hasAnyPermission(supabase, ["finance.write", "finance.manage"]),
    supabase
      .from("hr_core_legal_entities")
      .select("id, name")
      .eq("tenant_id", tenantId)
      .order("name", { ascending: true }),
    supabase
      .from("hr_core_employees")
      .select("id, first_name, last_name")
      .eq("tenant_id", tenantId)
      .order("last_name", { ascending: true })
      .limit(500),
  ]);

  const errParam = Array.isArray(sp.error) ? sp.error[0] : sp.error;
  const listErr = resolveFepr3ActionErrorMessage(t, errParam);
  const summary =
    !runData.load_error && runData.runs.length > 0
      ? buildEmployeePaymentRunListSummary(runData.runs)
      : null;

  const legalEntities = (legalEntitiesRes.data ?? []) as { id: string; name: string | null }[];
  const employees = (employeesRes.data ?? []) as { id: string; first_name: string | null; last_name: string | null }[];

  const legalEntityOptions = legalEntities.map((le) => ({
    value: le.id,
    label: le.name ?? le.id,
  }));

  const employeeOptions = employees.map((e) => {
    const fn = e.first_name?.trim() ?? "";
    const ln = e.last_name?.trim() ?? "";
    return { value: e.id, label: [fn, ln].filter(Boolean).join(" ") || "—" };
  });

  return (
    <EmployeePaymentRunsClient
      runs={runData.runs}
      filters={parsed}
      loadError={runData.load_error}
      listErr={listErr}
      filterErrKey={filterErrKey}
      hasActiveFilters={Boolean(filtersToUse)}
      summary={summary}
      legalEntityOptions={legalEntityOptions}
      employeeOptions={employeeOptions}
      canWrite={canWrite}
    />
  );
}
