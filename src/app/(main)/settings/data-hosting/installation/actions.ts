"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { Routes } from "@/lib/routes";
import { clampTenantQuota } from "@/lib/setup/installation-limits";

/**
 * Aktualisiert das Tenant-Quota dynamisch.
 *
 * Erfolg / Misserfolg werden ueber die Query-Parameter ?ok=1 oder ?error=<code>
 * an die Settings-Seite zurueckgegeben. Der RPC stellt sicher, dass nur Admins
 * das Quota anheben/senken duerfen und dass es nicht unter den belegten
 * Bestand fallen kann.
 */
export async function updateInstallationQuotaAction(formData: FormData) {
  const raw = String(formData.get("tenant_quota") ?? "").trim();
  const parsed = Number.parseInt(raw, 10);
  const quota = clampTenantQuota(parsed);

  if (!Number.isFinite(parsed) || quota !== parsed) {
    redirect(`${Routes.settings.dataHosting.installation}?error=invalid_quota`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_installation_tenant_quota", {
    p_quota: quota,
  });

  if (error) {
    redirect(
      `${Routes.settings.dataHosting.installation}?error=${encodeURIComponent(
        error.message,
      )}`,
    );
  }

  revalidatePath(Routes.settings.dataHosting.installation);
  redirect(`${Routes.settings.dataHosting.installation}?ok=1`);
}

function parsePositiveInt(raw: FormDataEntryValue | null): number | null {
  const value = Number.parseInt(String(raw ?? "").trim(), 10);
  return Number.isFinite(value) && value >= 1 ? value : null;
}

export async function updateInstallationSessionPolicyAction(formData: FormData) {
  const params = {
    p_inactivity_default_minutes: parsePositiveInt(
      formData.get("inactivity_default_minutes"),
    ),
    p_inactivity_min_minutes: parsePositiveInt(
      formData.get("inactivity_min_minutes"),
    ),
    p_inactivity_max_minutes: parsePositiveInt(
      formData.get("inactivity_max_minutes"),
    ),
    p_timebox_default_hours: parsePositiveInt(formData.get("timebox_default_hours")),
    p_timebox_min_hours: parsePositiveInt(formData.get("timebox_min_hours")),
    p_timebox_max_hours: parsePositiveInt(formData.get("timebox_max_hours")),
  };

  if (Object.values(params).some((value) => value == null)) {
    redirect(`${Routes.settings.dataHosting.installation}?session_error=invalid_bounds`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_installation_session_policy", params);

  if (error) {
    redirect(
      `${Routes.settings.dataHosting.installation}?session_error=${encodeURIComponent(error.message)}`,
    );
  }

  revalidatePath(Routes.settings.dataHosting.installation);
  redirect(`${Routes.settings.dataHosting.installation}?session_ok=1`);
}
