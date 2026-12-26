"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { datevRowsFromMapping } from "@/lib/finance/datev/mapping-from-rows";
import { presetForSkr } from "@/lib/finance/datev/presets";
import type { DatevMapping } from "@/lib/finance/datev/types";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

async function tenantIdOf(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.rpc("current_tenant_id");
  return (data as string | null) ?? null;
}

export async function createFinanceDatevTarget(input: {
  name: string;
  skr: DatevMapping["skr"];
  advisorNo: string;
  clientNo: string;
  fiscalYearStart: string;
  accountLength: 4 | 8;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await tenantIdOf(supabase);
  if (!tenantId) return { ok: false, error: "NO_TENANT" };

  const { data: target, error } = await supabase
    .from("finance_datev_targets")
    .insert({
      tenant_id: tenantId,
      name: input.name.trim(),
      skr: input.skr,
      advisor_no: input.advisorNo.trim(),
      client_no: input.clientNo.trim(),
      fiscal_year_start: input.fiscalYearStart,
      account_length: input.accountLength,
    })
    .select("id")
    .single();
  if (error || !target) return { ok: false, error: error?.message ?? "insert failed" };

  const mapping = presetForSkr(input.skr);
  const { accountRows, buRows } = datevRowsFromMapping(mapping);
  const accIns = await supabase.from("finance_datev_account_map").insert(
    accountRows.map((row) => ({ ...row, tenant_id: tenantId, target_id: target.id })),
  );
  if (accIns.error) return { ok: false, error: accIns.error.message };
  const buIns = await supabase.from("finance_datev_bu_map").insert(
    buRows.map((row) => ({ ...row, tenant_id: tenantId, target_id: target.id })),
  );
  if (buIns.error) return { ok: false, error: buIns.error.message };

  revalidatePath(Routes.settings.modules.finance.datev);
  revalidatePath(Routes.finance.datevExport);
  return { ok: true };
}

export async function saveFinanceDatevMaps(input: {
  targetId: string;
  accountRows: { kind: string; tax_rate_bps: number | null; account: string }[];
  buRows: { direction: string; tax_rate_bps: number; bu_key: string }[];
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await tenantIdOf(supabase);
  if (!tenantId) return { ok: false, error: "NO_TENANT" };

  await supabase.from("finance_datev_account_map").delete().eq("target_id", input.targetId);
  await supabase.from("finance_datev_bu_map").delete().eq("target_id", input.targetId);

  const accIns = await supabase.from("finance_datev_account_map").insert(
    input.accountRows.map((row) => ({ ...row, tenant_id: tenantId, target_id: input.targetId })),
  );
  if (accIns.error) return { ok: false, error: accIns.error.message };
  const buIns = await supabase.from("finance_datev_bu_map").insert(
    input.buRows.map((row) => ({ ...row, tenant_id: tenantId, target_id: input.targetId })),
  );
  if (buIns.error) return { ok: false, error: buIns.error.message };

  revalidatePath(Routes.settings.modules.finance.datev);
  return { ok: true };
}
