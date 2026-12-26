"use server";

import { revalidatePath } from "next/cache";

import { requestManagedUserPasswordRecovery } from "@/app/(main)/settings/access/actions";
import { createServiceRoleClient } from "@/lib/database/server";
import { Routes } from "@/lib/routes";
import { requireManagedUserTarget } from "@/lib/settings/managed-user-admin.server";

export type PasswordRequestActionResult = { ok: true; link?: string } | { ok: false; error: string };

async function loadOpenRequest(requestId: string) {
  // Prüft roles.manage und dass der Benutzer zur Firma des Admins gehört.
  const service = await createServiceRoleClient();
  const { data } = await service
    .from("password_reset_requests")
    .select("id, user_id, status")
    .eq("id", requestId)
    .maybeSingle();
  const row = data as { id: string; user_id: string | null; status: string } | null;
  if (!row?.user_id || row.status !== "open") return null;
  const context = await requireManagedUserTarget(row.user_id);
  return { row, context };
}

/** Erzeugt den Wiederherstellungslink (wie unter Zugriff → Benutzer) und schließt die Anfrage ab. */
export async function createLinkForPasswordRequestAction(requestId: string): Promise<PasswordRequestActionResult> {
  try {
    const loaded = await loadOpenRequest(requestId);
    if (!loaded) return { ok: false, error: "request_not_open" };
    const result = await requestManagedUserPasswordRecovery(loaded.row.user_id!);
    if (result.status !== "ok" || !result.recoveryLink) {
      return { ok: false, error: "recovery_delivery_failed" };
    }
    await loaded.context.service
      .from("password_reset_requests")
      .update({ status: "link_created", handled_by: loaded.context.actorUserId, handled_at: new Date().toISOString() })
      .eq("id", requestId);
    revalidatePath(Routes.settings.accessPasswordRequests);
    return { ok: true, link: result.recoveryLink };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "unknown" };
  }
}

export async function dismissPasswordRequestAction(requestId: string): Promise<PasswordRequestActionResult> {
  try {
    const loaded = await loadOpenRequest(requestId);
    if (!loaded) return { ok: false, error: "request_not_open" };
    await loaded.context.service
      .from("password_reset_requests")
      .update({ status: "dismissed", handled_by: loaded.context.actorUserId, handled_at: new Date().toISOString() })
      .eq("id", requestId);
    revalidatePath(Routes.settings.accessPasswordRequests);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "unknown" };
  }
}
