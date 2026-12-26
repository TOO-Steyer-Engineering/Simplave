"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { clampInt } from "@/lib/auth/session-policy";

export async function setTenantSessionPolicyAction(
  tenantId: string,
  inactivityMinutes: number | null,
  timeboxHours: number | null,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "not_authenticated" };

  const { data: isAdmin } = await supabase.rpc("has_plus_admin");
  if (isAdmin !== true) return { error: "forbidden" };

  const { data: boundsRaw } = await supabase.rpc("get_installation_session_bounds");
  const bounds = (Array.isArray(boundsRaw) ? boundsRaw[0] : boundsRaw) as
    | Record<string, number>
    | null
    | undefined;

  if (!bounds) return { error: "bounds_unavailable" };

  const payload: {
    tenant_id: string;
    session_inactivity_minutes?: number | null;
    session_timebox_hours?: number | null;
  } = { tenant_id: tenantId };

  if (inactivityMinutes != null) {
    payload.session_inactivity_minutes = clampInt(
      inactivityMinutes,
      bounds.inactivity_min_minutes,
      bounds.inactivity_max_minutes,
    );
  } else {
    payload.session_inactivity_minutes = null;
  }

  if (timeboxHours != null) {
    payload.session_timebox_hours = clampInt(
      timeboxHours,
      bounds.timebox_min_hours,
      bounds.timebox_max_hours,
    );
  } else {
    payload.session_timebox_hours = null;
  }

  const { error } = await supabase
    .from("tenant_settings")
    .upsert(payload, { onConflict: "tenant_id" });

  if (error) return { error: error.message };

  revalidatePath("/settings/app/security");
  revalidatePath("/", "layout");
  return {};
}
