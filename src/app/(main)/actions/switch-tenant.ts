"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { switchActiveTenant } from "@/lib/setup/tenant-membership.server";

async function redirectAfterSwitch(): Promise<string> {
  const referer = (await headers()).get("referer");
  if (referer) {
    try {
      const url = new URL(referer);
      return `${url.pathname}${url.search}`;
    } catch {
      // ignore malformed referer
    }
  }
  return "/";
}

/**
 * Wechselt den aktiven Tenant fuer den eingeloggten User und revalidiert
 * den App-Shell. Bei Fehler Redirect mit ?error=… statt throw (Next.js 16).
 */
export async function switchTenantAction(formData: FormData): Promise<void> {
  const tenantId = String(formData.get("tenantId") ?? "").trim();
  if (!tenantId) {
    redirect(await redirectAfterSwitch());
  }

  try {
    await switchActiveTenant(tenantId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "unknown_error";
    redirect(`/?error=${encodeURIComponent(msg)}`);
  }

  revalidatePath("/", "layout");
  revalidatePath("/company/profile");
  revalidatePath("/company/locations");
  revalidatePath("/company/banking");
  revalidatePath("/company/branding");
  revalidatePath("/company/legal-entities");
  revalidatePath("/company/taxes");
  revalidatePath("/settings/company");

  redirect(await redirectAfterSwitch());
}

/**
 * Wechsel ohne Weiterleitung: der Aufrufer lädt danach die Seite komplett neu.
 * Ein weicher Router-Refresh brach ab, wenn die aktuelle Seite in der neuen Firma
 * weiterleitet (fehlende Rechte), und Client-Daten der alten Firma blieben stehen.
 */
export async function switchTenantForReloadAction(
  tenantId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const id = tenantId.trim();
  if (!id) return { ok: false, error: "missing_tenant" };
  try {
    await switchActiveTenant(id);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "unknown_error" };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
