import { createClient } from "@/lib/database/server";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

export async function requireSettingsAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "auth" };

  const { data: isAdmin } = await supabase.rpc("has_tenant_role", {
    role_codes: ["admin", "IT/Admin", "office"],
  });
  if (!isAdmin) return { ok: false as const, error: "forbidden" };

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false as const, error: "no_tenant" };

  return { ok: true as const, supabase, tenantId };
}
