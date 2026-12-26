import type { SupabaseClient } from "@supabase/supabase-js";
import { detachBankIdFromSnapshot } from "./company-bank-history-adjust";

type SnapshotRow = { id: string; company_snapshot: unknown };

async function detachInTable(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string,
  table: { schema?: string; name: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const base = table.schema ? supabase.schema(table.schema).from(table.name) : supabase.from(table.name);
  const { data, error } = await base
    .select("id, company_snapshot")
    .eq("tenant_id", tenantId)
    .not("company_snapshot", "is", null);
  if (error) return { ok: false, error: error.message };

  for (const row of (data ?? []) as SnapshotRow[]) {
    const detached = detachBankIdFromSnapshot(row.company_snapshot, accountId);
    if (!detached.changed) continue;
    const updateBase = table.schema
      ? supabase.schema(table.schema).from(table.name)
      : supabase.from(table.name);
    const { error: snapshotError } = await updateBase
      .update({ company_snapshot: detached.next })
      .eq("id", row.id)
      .eq("tenant_id", tenantId);
    if (snapshotError) return { ok: false, error: snapshotError.message };
    const fkBase = table.schema
      ? supabase.schema(table.schema).from(table.name)
      : supabase.from(table.name);
    await fkBase.update({ bank_account_id: null }).eq("id", row.id).eq("tenant_id", tenantId);
  }
  return { ok: true };
}

/**
 * Löst den Live-Bezug in eingefrorenen Belegen. Zahlungsdaten im Snapshot bleiben.
 */
export async function detachHistoricalBankReferences(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const invoices = await detachInTable(supabase, tenantId, accountId, { name: "finance_invoices" });
  if (!invoices.ok) return invoices;
  return detachInTable(supabase, tenantId, accountId, { schema: "finance", name: "offers" });
}
