import { createClient } from "@/lib/database/server";

/**
 * Liefert den im System hinterlegten Währungscode des aktuellen Tenants.
 * Nutzer definiert diese in den Einstellungen (Währung & Formate).
 */
export async function getTenantCurrencyCode(): Promise<string> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return "EUR";

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.tenant_id) return "EUR";

  const { data: tenant } = await supabase
    .from("tenants")
    .select("default_currency_code")
    .eq("id", profile.tenant_id)
    .maybeSingle();

  return tenant?.default_currency_code ?? "EUR";
}
