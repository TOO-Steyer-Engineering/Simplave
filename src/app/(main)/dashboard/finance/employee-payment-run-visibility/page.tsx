import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { buildEmployeePaymentRunVisibilityFoundation } from "@/lib/finance/employee-payment-run-visibility-foundation";
import { listEmployeePaymentRunsWithItems } from "@/lib/finance/employee-payment-run-read-model";
import {
  hasActiveEmployeePaymentRunListFilters,
  parseEmployeePaymentRunListFilters,
  validateEmployeePaymentRunListFilters,
} from "@/lib/finance/employee-payment-run-list-filters";
import { EmployeePaymentRunVisibilityClient } from "./EmployeePaymentRunVisibilityClient";

export default async function EmployeePaymentRunVisibilityPage({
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

  const [runData, legalEntitiesRes, employeesRes] = await Promise.all([
    listEmployeePaymentRunsWithItems(supabase, tenantId, filtersToUse),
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

  const foundation = buildEmployeePaymentRunVisibilityFoundation();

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
    <EmployeePaymentRunVisibilityClient
      foundation={foundation}
      runs={runData.runs}
      filters={parsed}
      loadError={runData.load_error}
      legalEntityOptions={legalEntityOptions}
      employeeOptions={employeeOptions}
    />
  );
}
