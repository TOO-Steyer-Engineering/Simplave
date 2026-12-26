import "server-only";
import { createServiceRoleClient } from "@/lib/database/server";

/**
 * Fallback-Quota wenn installation_settings nicht lesbar ist.
 * Kein hartes Firmenlimit mehr — hoher Wert, damit Anlegen nicht blockiert.
 */
export const DEFAULT_TENANT_QUOTA = 9999 as const;

export type InstallationStatus = {
  /** Aktuell angelegte Firmen. */
  tenantsInUse: number;
  /** Maximale Firmenzahl gemaess installation_settings (dynamisch). */
  tenantQuota: number;
  /** Verbleibende freie Slots (>= 0). */
  remaining: number;
  /** true, sobald keine weitere Firma mehr angelegt werden darf. */
  quotaReached: boolean;
};

async function readTenantQuota(): Promise<number> {
  try {
    const service = await createServiceRoleClient();
    const { data, error } = await service
      .from("installation_settings")
      .select("tenant_quota")
      .eq("singleton", true)
      .maybeSingle();
    if (error || !data) return DEFAULT_TENANT_QUOTA;
    const raw = (data as { tenant_quota?: number | null }).tenant_quota;
    return typeof raw === "number" && Number.isFinite(raw) && raw >= 1
      ? Math.floor(raw)
      : DEFAULT_TENANT_QUOTA;
  } catch {
    return DEFAULT_TENANT_QUOTA;
  }
}

async function readTenantCount(): Promise<number | null> {
  try {
    const service = await createServiceRoleClient();
    const { count, error } = await service
      .from("tenants")
      .select("id", { count: "exact", head: true });
    if (error) return null;
    return count ?? 0;
  } catch {
    return null;
  }
}

/**
 * Liest den aktuellen Tenant-Bestand und das konfigurierte Quota.
 * Verwendet den Service-Role-Client, daher RLS-frei und immer konsistent.
 */
export async function getInstallationStatus(): Promise<InstallationStatus> {
  const [tenantCount, tenantQuota] = await Promise.all([
    readTenantCount(),
    readTenantQuota(),
  ]);
  const tenantsInUse = tenantCount ?? 0;
  const remaining = Math.max(0, tenantQuota - tenantsInUse);
  return {
    tenantsInUse,
    tenantQuota,
    remaining,
    quotaReached: remaining === 0,
  };
}

/**
 * Liefert true, wenn die DB noch keinerlei Tenants enthaelt – dann ist eine
 * Ersteinrichtung erforderlich (Admin + erste Firma anlegen).
 *
 * Faellt bei Fehlern bewusst auf "kein Erst-Setup" zurueck, damit ein DB-Glitch
 * nicht versehentlich einen offen erreichbaren Setup-Bildschirm einblendet.
 */
export async function isFirstSetupRequired(): Promise<boolean> {
  const tenantCount = await readTenantCount();
  if (tenantCount === null) return false;
  return tenantCount === 0;
}

export type ConfigureAdminSummary = {
  configured: boolean;
  companyName: string | null;
  adminDisplayName: string | null;
  adminEmail: string | null;
};

/**
 * Liest Firma und Admin fuer die Configure-Seite.
 * Bevorzugt den Tenant mit zugewiesener Admin-Rolle (nicht den aeltesten
 * Tenant – es kann z. B. leere Rest-Tenants aus abgebrochenen Setups geben).
 */
export async function getConfigureAdminSummary(): Promise<ConfigureAdminSummary> {
  const empty: ConfigureAdminSummary = {
    configured: false,
    companyName: null,
    adminDisplayName: null,
    adminEmail: null,
  };

  try {
    const service = await createServiceRoleClient();

    const { data: adminRows, error: adminErr } = await service
      .from("user_roles")
      .select(
        "user_id, tenant_id, roles!inner(name), tenants!inner(id, name, created_at)",
      )
      .eq("roles.name", "admin");

    if (adminErr) {
      return empty;
    }

    const readTenantCreatedAt = (row: { tenants?: unknown }): unknown =>
      (row.tenants as { created_at?: string | null } | null | undefined)
        ?.created_at;
    const adminRow = [...(adminRows ?? [])].sort((a, b) => {
      const aTs = Date.parse(String(readTenantCreatedAt(a) ?? 0));
      const bTs = Date.parse(String(readTenantCreatedAt(b) ?? 0));
      return bTs - aTs;
    })[0];

    if (!adminRow?.user_id || !adminRow.tenant_id) {
      return empty;
    }

    const tenantId = adminRow.tenant_id;
    const tenantRecord = adminRow.tenants as unknown as
      | { id: string; name: string | null; created_at?: string | null }
      | null
      | undefined;

    const [{ data: settings }, { data: profile }, authLookup] = await Promise.all([
      service
        .from("tenant_settings")
        .select("legal_name")
        .eq("tenant_id", tenantId)
        .maybeSingle(),
      service
        .from("profiles")
        .select("email, display_name")
        .eq("id", adminRow.user_id)
        .maybeSingle(),
      service.auth.admin.getUserById(adminRow.user_id).catch(() => null),
    ]);

    const authUser = authLookup?.data?.user ?? null;
    const metadata = authUser?.user_metadata as { display_name?: string } | undefined;

    return {
      configured: true,
      companyName: settings?.legal_name ?? tenantRecord?.name ?? null,
      adminDisplayName: profile?.display_name ?? metadata?.display_name ?? null,
      adminEmail: profile?.email ?? authUser?.email ?? null,
    };
  } catch {
    return empty;
  }
}
