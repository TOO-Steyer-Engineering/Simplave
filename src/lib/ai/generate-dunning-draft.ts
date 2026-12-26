"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { listOpenItems } from "@/lib/finance/open-items-service";
import { getTenantAiAssistMode, isAiDraftingEnabled } from "./ai-assist-policy";
import { redactOpenItems } from "./redaction";
import { normalizeDunningDraftBody } from "./parse-dunning-draft";
import { buildDunningDraftPrompt } from "./prompts/dunning";
import { generateLocalCompletion } from "./local-llm-client";
import { insertAiDraft } from "./ai-drafts-service";

export type GenerateDunningDraftResult =
  | { ok: true; draftId: string }
  | { ok: false; error: string };

/**
 * Erzeugt einen Mahn-/Erinnerungs-Entwurf fuer einen Kunden aus dessen offenen
 * Posten. Liest ueber den RLS-Session-Client (Mandanten-Isolation), ruft das
 * lokale Modell und speichert den Entwurf mit Status 'pending' (kein Versand).
 */
export async function generateDunningDraft(input: {
  customerId: string;
  level?: number;
}): Promise<GenerateDunningDraftResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    return { ok: false, error: "forbidden" };
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const mode = await getTenantAiAssistMode(supabase, tenantId);
  if (!isAiDraftingEnabled(mode)) return { ok: false, error: "ai_disabled_for_tenant" };

  const customerId = input.customerId?.trim();
  if (!customerId) return { ok: false, error: "customer_required" };

  const level = Math.min(3, Math.max(1, Math.floor(input.level ?? 1)));

  const items = await listOpenItems(supabase, tenantId, {
    customerId,
    dunningEligibleOnly: true,
    limit: 100,
  });
  if (items.length === 0) return { ok: false, error: "no_dunning_items" };

  const customerLabel = items.find((i) => i.customer_name)?.customer_name ?? "Kunde";
  const redacted = redactOpenItems(items, { maskCustomerNames: false });
  const { system, prompt } = buildDunningDraftPrompt({
    customerLabel,
    items: redacted,
    level,
    locale: "de",
  });

  let output: string;
  let model: string | null = null;
  try {
    const result = await generateLocalCompletion({ system, prompt, temperature: 0.2, maxTokens: 600 });
    output = result.text;
    model = result.model;
  } catch {
    output = [
      `Mahnung Stufe ${level} — ${customerLabel}`,
      "",
      ...redacted.slice(0, 12).map((item) => {
        const nr = item.rechnungsnummer ?? "—";
        const due = item.faelligAm ?? "—";
        return `- ${nr}: fällig ${due}`;
      }),
      "",
      "Bitte den offenen Betrag zeitnah ausgleichen. (Vorlage ohne lokales LLM.)",
    ].join("\n");
    model = "template";
  }

  output = normalizeDunningDraftBody(output);

  const inserted = await insertAiDraft(supabase, {
    tenantId,
    scope: "dunning",
    entityId: customerId,
    inputSnapshot: { level, customerLabel, items: redacted },
    output,
    model,
    createdBy: user.id,
  });
  if (!inserted.ok) return { ok: false, error: inserted.error };

  revalidatePath("/dashboard/finance/finance-core-dunning");
  return { ok: true, draftId: inserted.id };
}
