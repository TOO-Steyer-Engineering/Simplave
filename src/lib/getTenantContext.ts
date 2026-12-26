import { cache } from "react";
import { redirect } from 'next/navigation';
import {
  getCurrentUserProfile,
  resolveEffectiveTenantId,
  getServerSupabase,
  requireCurrentUser,
} from "@/lib/server/request-context";

export type TenantContext = {
  user: { id: string; email: string | null };
  /** tenant_id = aktuell aktive Firma (nach Switcher-Wechsel), nicht nur Default-Firma. */
  profile: { id: string; tenant_id: string; display_name: string | null };
  tenant: { id: string; name: string | null };
};

export const getTenantContext = cache(async function getTenantContext(): Promise<TenantContext> {
  const [supabase, user, profile, effectiveTenantId] = await Promise.all([
    getServerSupabase(),
    requireCurrentUser("/auth"),
    getCurrentUserProfile(),
    resolveEffectiveTenantId(),
  ]);

  const tenantId = effectiveTenantId ?? profile?.tenant_id ?? null;
  if (!tenantId || !profile?.id) redirect('/setup');

  const { data: tenant, error: tenantErr } = await supabase
    .from('tenants')
    .select('id, name')
    .eq('id', tenantId)
    .maybeSingle();

  if (tenantErr) {
    throw new Error(`Tenant load failed: ${tenantErr.message}`);
  }

  return {
    user: { id: user.id, email: user.email ?? null },
    profile: {
      id: profile.id,
      tenant_id: tenantId,
      display_name: profile.display_name ?? null,
    },
    tenant: { id: tenant?.id ?? tenantId, name: tenant?.name ?? null },
  };
});
