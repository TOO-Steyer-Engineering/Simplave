import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  hasAnyPermission,
  hasPermission,
  PERMISSION_KEYS,
} from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { getTenantAiAssistMode, isAiDraftingEnabled } from "@/lib/ai/ai-assist-policy";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";

export async function loadEntityDocumentMenuCapabilities(
  supabase: SupabaseClient,
): Promise<EntityDocumentMenuCapabilities> {
  const canWriteFinance = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const hasAiPermission = await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST);

  let canUseAiAssist = false;
  if (hasAiPermission) {
    const tenantId = await resolveEffectiveTenantId();
    if (tenantId) {
      const mode = await getTenantAiAssistMode(supabase, tenantId);
      canUseAiAssist = isAiDraftingEnabled(mode);
    }
  }

  return {
    canWriteFinance,
    canUseAiAssist,
    canAccessDocuments: true,
  };
}
