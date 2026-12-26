import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompanyBankCorrespondent } from "@/lib/company/company-bank-correspondent";

export async function listCorrespondentsForTenant(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<CompanyBankCorrespondent[]> {
  const { data, error } = await supabase
    .from("company_bank_account_correspondents")
    .select("id, bank_account_id, currency_code, bank_name, swift, account_number")
    .eq("tenant_id", tenantId)
    .order("currency_code");
  if (error || !data) return [];
  return data.map((r) => ({
    id: r.id as string,
    bankAccountId: r.bank_account_id as string,
    currencyCode: r.currency_code as string,
    bankName: r.bank_name as string,
    swift: r.swift as string,
    accountNumber: r.account_number as string,
  }));
}

export async function replaceCorrespondentsForAccount(
  supabase: SupabaseClient,
  tenantId: string,
  bankAccountId: string,
  rows: Array<{ currency_code: string; bank_name: string; swift: string; account_number: string }>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error: delErr } = await supabase
    .from("company_bank_account_correspondents")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", bankAccountId);
  if (delErr) return { ok: false, error: delErr.message };

  if (rows.length === 0) return { ok: true };

  const payload = rows.map((row) => ({
    tenant_id: tenantId,
    bank_account_id: bankAccountId,
    currency_code: row.currency_code,
    bank_name: row.bank_name,
    swift: row.swift,
    account_number: row.account_number,
  }));

  const { error: insErr } = await supabase.from("company_bank_account_correspondents").insert(payload);
  if (insErr) return { ok: false, error: insErr.message };

  return { ok: true };
}
