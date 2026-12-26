import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getServerTranslator } from "@/i18n/server";
import { listCostCenters } from "@/lib/cost-centers/list-cost-centers";
import { ensureDefaultNumberSequences } from "@/lib/sequences/ensure-defaults.server";
import { peekCoreSequenceNumber } from "@/lib/sequences/peek";

export type EmployeeFormDeptLoc = { id: string; name: string };
export type EmployeeFormManagerOption = { id: string; label: string };
export type EmployeeFormCostCenterOption = { id: string; code: string | null; name: string };

export type EmployeeFormOptions = {
  departments: EmployeeFormDeptLoc[];
  locations: EmployeeFormDeptLoc[];
  managers: EmployeeFormManagerOption[];
  costCenters: EmployeeFormCostCenterOption[];
  suggestedEmployeeNumber: string | null;
};

type ManagerRow = {
  id: string;
  employee_number?: string | null;
  first_name?: string | null;
  last_name?: string | null;
};

function toManagerOptions(rows: ManagerRow[]): EmployeeFormManagerOption[] {
  const options: EmployeeFormManagerOption[] = [];
  for (const row of rows) {
    const first = (row.first_name ?? "").trim();
    const last = (row.last_name ?? "").trim();
    const num = (row.employee_number ?? "").trim();
    const name = [last, first].filter(Boolean).join(", ").trim();
    const label = name ? (num ? `${name} (${num})` : name) : num || "—";
    options.push({ id: row.id, label });
  }
  return options;
}

export async function loadEmployeeFormOptions(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<EmployeeFormOptions> {
  const { locale } = await getServerTranslator(tenantId);
  await ensureDefaultNumberSequences(supabase);

  const [deptRes, locRes, mgrRes, costCenterRows, suggestedEmployeeNumber] = await Promise.all([
    supabase.from("departments").select("id,name").order("name", { ascending: true }),
    supabase.from("locations").select("id,name").order("name", { ascending: true }),
    supabase
      .from("hr_core_employees")
      .select("id, employee_number, first_name, last_name")
      .order("last_name", { ascending: true })
      .limit(5000),
    listCostCenters(supabase, { locale, activeOnly: true }),
    peekCoreSequenceNumber(supabase, "employee").catch(() => null),
  ]);

  return {
    departments: (deptRes.data ?? []) as EmployeeFormDeptLoc[],
    locations: (locRes.data ?? []) as EmployeeFormDeptLoc[],
    managers: toManagerOptions((mgrRes.data ?? []) as ManagerRow[]),
    costCenters: costCenterRows.map((center) => ({
      id: center.id,
      code: center.code,
      name: center.name,
    })),
    suggestedEmployeeNumber,
  };
}
