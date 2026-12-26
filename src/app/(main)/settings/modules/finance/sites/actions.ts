"use server";

import { createClient } from "@/lib/database/server";
import { revalidatePath } from "next/cache";
import { requireFinanceRoleForSequences } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

export async function updateFinanceSiteLocationAction(input: {
  siteId: string;
  locationId: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  await requireFinanceRoleForSequences(
    supabase,
    `${Routes.settings.modules.finance.sites}?error=forbidden`
  );

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
    .maybeSingle();
  const tenantId = profile?.tenant_id as string | undefined;
  if (!tenantId) return { ok: false, error: "TENANT_NOT_SET" };

  const siteId = input.siteId?.trim();
  if (!siteId) return { ok: false, error: "SITE_ID_REQUIRED" };

  const { data: siteRow, error: siteErr } = await supabase
    .schema("core")
    .from("sites")
    .select("id, tenant_id")
    .eq("id", siteId)
    .maybeSingle();
  if (siteErr || !siteRow) return { ok: false, error: "SITE_NOT_FOUND" };
  if ((siteRow.tenant_id as string) !== tenantId) {
    return { ok: false, error: "SITE_TENANT_MISMATCH" };
  }

  const nextLoc = input.locationId?.trim() || null;
  if (nextLoc) {
    const { data: locRow, error: locErr } = await supabase
      .from("locations")
      .select("id, tenant_id")
      .eq("id", nextLoc)
      .maybeSingle();
    if (locErr || !locRow) return { ok: false, error: "LOCATION_NOT_FOUND" };
    if ((locRow.tenant_id as string) !== tenantId) {
      return { ok: false, error: "LOCATION_TENANT_MISMATCH" };
    }
  }

  const { error: updErr } = await supabase
    .schema("core")
    .from("sites")
    .update({ location_id: nextLoc })
    .eq("id", siteId)
    .eq("tenant_id", tenantId);

  if (updErr) {
    return { ok: false, error: updErr.message };
  }

  revalidatePath(Routes.settings.modules.finance.sites);
  revalidatePath(Routes.settings.modules.finance.sequences);
  return { ok: true };
}
