"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireHrCoreManage } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

export type CreatePayrollPeriodResult =
  | { ok: true; periodId: string }
  | { ok: false; error: string };

export async function createPayrollPeriodAction(input: {
  year: number;
  month: number;
  legalEntityId: string | null;
}): Promise<CreatePayrollPeriodResult> {
  const supabase = await createClient();
  await requireHrCoreManage(supabase);

  const { data: tenantId } = await supabase.rpc("current_tenant_id");
  if (!tenantId) return { ok: false, error: "tenant_not_found" };

  const { data, error } = await supabase
    .from("hr_core_pay_periods")
    .insert({
      tenant_id: tenantId,
      legal_entity_id: input.legalEntityId || null,
      year: input.year,
      month: input.month,
      status: "OPEN",
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "insert_failed" };

  revalidatePath(Routes.hr.root);
  revalidatePath(Routes.hr.payrollPeriods);
  revalidatePath(Routes.hr.payroll);
  return { ok: true, periodId: data.id as string };
}
