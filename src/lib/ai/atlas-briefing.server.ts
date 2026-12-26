"use server";

import "server-only";

import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import type { AtlasDomain } from "@/lib/ai/atlas-domains";
import { domainsToLoad, resolveAtlasDomains } from "@/lib/ai/atlas-domains";
import { formatAtlasBriefing, formatAtlasContextBlock } from "@/lib/ai/atlas-briefing";
import {
  appendFollowUpPrompt,
  type AtlasBriefingAction,
  type AtlasFollowUpContext,
} from "@/lib/ai/atlas-follow-up";
import { loadBriefingActions } from "@/lib/ai/domain-action-providers.server";
import { getTenantAiAssistMode, isAiDraftingEnabled } from "@/lib/ai/ai-assist-policy";
import { loadAtlasResearchSections } from "@/lib/ai/atlas-research-sections.server";

export type AtlasBriefingResult =
  | {
      ok: true;
      briefing: string;
      sectionCount: number;
      followUp: AtlasFollowUpContext | null;
      atlasActions: AtlasBriefingAction[];
    }
  | { ok: false; error: string };

async function resolveTenantId(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<string | null> {
  try {
    const { data } = await supabase.rpc("current_tenant_id");
    if (typeof data === "string" && data.trim()) return data;
  } catch {
    /* ignore */
  }
  return resolveEffectiveTenantId();
}

export async function getAtlasBriefing(input?: {
  domains?: AtlasDomain[];
  userText?: string;
}): Promise<AtlasBriefingResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    return { ok: false, error: "forbidden" };
  }

  const tenantId = await resolveTenantId(supabase);
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const domains =
    input?.domains ??
    domainsToLoad(input?.userText ? resolveAtlasDomains(input.userText) : new Set(["overview"]));

  const sections = await loadAtlasResearchSections(supabase, tenantId, domains);
  const asOf = new Date().toISOString().slice(0, 10);

  let followUp: AtlasFollowUpContext | null = null;
  let atlasActions: AtlasBriefingAction[] = [];

  // Ein explizit abgeschalteter Mandant soll keine Entwurfs-Buttons sehen,
  // die im Server-Gate ohnehin scheitern (siehe loadBriefingActions).
  const aiDraftingEnabled = isAiDraftingEnabled(await getTenantAiAssistMode(supabase, tenantId));

  const briefingActions = await loadBriefingActions(supabase, tenantId, domains, undefined, {
    aiDraftingEnabled,
  });
  atlasActions = briefingActions.actions;
  followUp = briefingActions.primaryFollowUp;

  const briefing = appendFollowUpPrompt(formatAtlasBriefing(sections, asOf), followUp);

  return {
    ok: true,
    briefing,
    sectionCount: sections.length,
    followUp,
    atlasActions,
  };
}

/** Für /api/ai/chat — schlanker Kontextblock. */
export async function buildAtlasChatContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  userText: string,
  maxChars = 8_000,
): Promise<string | null> {
  const domains = domainsToLoad(resolveAtlasDomains(userText));
  if (domains.length === 0) return null;

  const sections = await loadAtlasResearchSections(supabase, tenantId, domains);
  if (sections.length === 0) return null;

  const asOf = new Date().toISOString().slice(0, 10);
  const block = formatAtlasContextBlock(sections, asOf);
  if (block.length <= maxChars) return block;
  return `${block.slice(0, maxChars)}\n\n[Hinweis: Kontext gekürzt — bitte spezifischer fragen.]`;
}
