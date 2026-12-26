import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_AI_ASSIST_MODE,
  getTenantAiAssistMode,
  isAiDraftingEnabled,
} from "@/lib/ai/ai-assist-policy";

/**
 * Fake-Client fuer den einen Lesepfad der Policy:
 * from("tenant_settings").select(...).eq(...).maybeSingle()
 */
function fakeSupabase(result: { data: unknown; error: unknown }): SupabaseClient {
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => result,
  };
  return { from: () => chain } as unknown as SupabaseClient;
}

describe("getTenantAiAssistMode", () => {
  // On-Premise: Atlas wird pro Kunde mitinstalliert. Der globale Schalter
  // (runtime-config ai.enabled) ist die Entscheidung — nicht ein Opt-in je Mandant.
  it("liefert den System-Default 'draft', wenn keine tenant_settings-Zeile existiert", async () => {
    const mode = await getTenantAiAssistMode(fakeSupabase({ data: null, error: null }), "t1");
    expect(mode).toBe("draft");
    expect(DEFAULT_AI_ASSIST_MODE).toBe("draft");
  });

  it("liefert den System-Default, wenn ai_assist_mode NULL/leer ist", async () => {
    const mode = await getTenantAiAssistMode(
      fakeSupabase({ data: { ai_assist_mode: null }, error: null }),
      "t1",
    );
    expect(mode).toBe("draft");
  });

  // Ein Lesefehler darf Atlas nicht stillschweigend lahmlegen — das war die
  // Ursache fuer „Atlas ist fuer diese Firma nicht aktiviert" bei frischen Installationen.
  it("liefert den System-Default bei einem Lesefehler statt 'forbidden'", async () => {
    const mode = await getTenantAiAssistMode(
      fakeSupabase({ data: null, error: { message: "boom" } }),
      "t1",
    );
    expect(mode).toBe("draft");
  });

  it("respektiert eine explizite Abschaltung 'forbidden'", async () => {
    const mode = await getTenantAiAssistMode(
      fakeSupabase({ data: { ai_assist_mode: "forbidden" }, error: null }),
      "t1",
    );
    expect(mode).toBe("forbidden");
    expect(isAiDraftingEnabled(mode)).toBe(false);
  });

  it("gibt 'draft' und 'auto' unveraendert durch", async () => {
    expect(
      await getTenantAiAssistMode(fakeSupabase({ data: { ai_assist_mode: "draft" }, error: null }), "t1"),
    ).toBe("draft");
    expect(
      await getTenantAiAssistMode(fakeSupabase({ data: { ai_assist_mode: "auto" }, error: null }), "t1"),
    ).toBe("auto");
  });

  it("faellt bei unbekanntem Wert auf den System-Default zurueck", async () => {
    const mode = await getTenantAiAssistMode(
      fakeSupabase({ data: { ai_assist_mode: "voelliger_unsinn" }, error: null }),
      "t1",
    );
    expect(mode).toBe("draft");
  });
});
