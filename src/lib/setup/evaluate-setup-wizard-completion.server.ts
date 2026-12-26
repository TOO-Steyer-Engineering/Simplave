import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AUTO_EVALUATED_BLOCK_IDS } from "@/lib/setup-wizard-registry";

export type SetupWizardAutoBlocks = Record<string, boolean>;

export async function evaluateSetupWizardCompletion(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<SetupWizardAutoBlocks> {
  const [
    tenantRes,
    hqRes,
    legalRes,
    bankRes,
    nonHqRes,
    settingsRes,
  ] = await Promise.all([
    supabase.from("tenants").select("name").eq("id", tenantId).maybeSingle(),
    supabase
      .from("locations")
      .select("country")
      .eq("tenant_id", tenantId)
      .eq("type", "hq")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("hr_core_legal_entities")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    supabase
      .from("company_bank_accounts")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("is_active", true),
    supabase
      .from("locations")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .neq("type", "hq"),
    supabase
      .from("tenant_settings")
      .select("documents_module_enabled")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
  ]);

  const tenantName = String(tenantRes.data?.name ?? "").trim();
  const hqCountry = String((hqRes.data as { country?: string } | null)?.country ?? "").trim();
  const hasLegal = (legalRes.count ?? 0) > 0;
  const hasBank = (bankRes.count ?? 0) > 0;
  const hasNonHqLocation = (nonHqRes.count ?? 0) > 0;
  const docsEnabled = Boolean(
    (settingsRes.data as { documents_module_enabled?: boolean } | null)?.documents_module_enabled,
  );

  const result: SetupWizardAutoBlocks = {};
  for (const blockId of AUTO_EVALUATED_BLOCK_IDS) {
    result[blockId] = false;
  }
  result.company_core_identity = Boolean(tenantName && hqCountry);
  result.legal_entity_identity = hasLegal;
  result.bank_accounts = hasBank;
  result.company_addresses_locations = hasNonHqLocation;
  result.documents_foundation = docsEnabled;
  return result;
}
