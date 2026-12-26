import { getCurrentTenantId } from "@/lib/server/request-context";

/**
 * Effektiver Mandant für die aktuelle Session (Branding, Rechnungsdaten, tenantgebundene Settings).
 * Nutzt profiles.active_tenant_id (Firmenwechsel) mit Fallback auf profiles.tenant_id –
 * identisch zu public.current_tenant_id() in der Datenbank.
 */
export async function getSessionTenantId(): Promise<string | null> {
  return getCurrentTenantId();
}
