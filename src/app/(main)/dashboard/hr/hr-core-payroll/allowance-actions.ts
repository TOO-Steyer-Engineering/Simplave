"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireHrCoreManage } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { buildPayrollAllowanceInsert } from "@/lib/hr/payroll-allowance-create";

export type CreatePayrollAllowanceResult =
  | {
      ok: true;
      allowance: {
        id: string;
        employee_id: string;
        type: string;
        name: string;
        amount: number;
        is_taxable: boolean;
        is_sv_relevant: boolean;
        valid_from: string;
        valid_to: string | null;
        employees?: { first_name: string | null; last_name: string | null };
      };
    }
  | { ok: false; error: string };

export async function createPayrollAllowanceAction(input: {
  employeeId: string;
  type: string;
  name: string;
  amount: string;
  isTaxable: boolean;
  isSvRelevant: boolean;
  validFrom: string;
}): Promise<CreatePayrollAllowanceResult> {
  const supabase = await createClient();
  await requireHrCoreManage(supabase);

  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  if (!tenantData) return { ok: false, error: "tenant_not_found" };

  const built = buildPayrollAllowanceInsert({
    tenantId: String(tenantData),
    employeeId: input.employeeId,
    type: input.type,
    name: input.name,
    amount: input.amount,
    isTaxable: input.isTaxable,
    isSvRelevant: input.isSvRelevant,
    validFrom: input.validFrom,
  });
  if (!built.ok) return { ok: false, error: built.error };

  const { data, error } = await supabase
    .from("hr_core_employee_allowances")
    .insert(built.row)
    .select("*, employees:hr_core_employees(first_name, last_name)")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "insert_failed" };

  revalidatePath(Routes.hr.root);
  revalidatePath(Routes.hr.payrollAllowances);
  revalidatePath(Routes.hr.payroll);
  return {
    ok: true,
    allowance: data as Extract<CreatePayrollAllowanceResult, { ok: true }>["allowance"],
  };
}
