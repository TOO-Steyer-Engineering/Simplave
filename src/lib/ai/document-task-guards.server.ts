import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/database/server";
import {
  hasAnyPermission,
  hasPermission,
  PERMISSION_KEYS,
} from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { getTenantAiAssistMode, isAiDraftingEnabled } from "./ai-assist-policy";
import { AI_BRAND_NAME } from "./atlas-brand";

export type TaskGuardResult =
  | { ok: true; supabase: SupabaseClient; userId: string; tenantId: string }
  | { ok: false; status: number; code: string; message: string };

export async function requireDocumentTaskAccess(
  requireFinance = false
): Promise<TaskGuardResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, status: 401, code: "unauthorized", message: "Bitte zuerst anmelden." };
  }

  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    return {
      ok: false,
      status: 403,
      code: "forbidden",
      message: `Keine Berechtigung für ${AI_BRAND_NAME}.`,
    };
  }

  if (requireFinance && !(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) {
    return {
      ok: false,
      status: 403,
      code: "finance_forbidden",
      message: "Keine Berechtigung zum Anlegen von Finanzdokumenten.",
    };
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) {
    return { ok: false, status: 400, code: "no_tenant", message: "Kein Mandant aktiv." };
  }

  const mode = await getTenantAiAssistMode(supabase, tenantId);
  if (!isAiDraftingEnabled(mode)) {
    return {
      ok: false,
      status: 403,
      code: "ai_disabled_for_tenant",
      message: `${AI_BRAND_NAME} ist für diesen Mandanten nicht aktiviert.`,
    };
  }

  return { ok: true, supabase, userId: user.id, tenantId };
}
