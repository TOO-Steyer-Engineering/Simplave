/**
 * Tenant-Policy fuer den KI-Assistenten (tenant_settings.ai_assist_mode).
 *
 * Atlas wird On-Premise pro Kunde mitinstalliert. Die Entscheidung „KI ja/nein"
 * faellt damit auf Instanz-Ebene ueber den globalen Schalter
 * (runtime-config.json → ai.enabled, siehe getAiRuntimeConfig) und ueber die
 * Berechtigung `ai.assist`. Ein zusaetzliches Opt-in je Mandant waere doppelte
 * Reibung: es hat frische Installationen stillschweigend lahmgelegt (Atlas
 * antwortete im Chat, verweigerte aber jeden Entwurf).
 *
 * Deshalb ist der System-Default 'draft'. `ai_assist_mode` bleibt als
 * *Abschalter* erhalten: setzt ein Betreiber einen Mandanten explizit auf
 * 'forbidden', wird das respektiert.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type AiAssistMode = "forbidden" | "draft" | "auto";

/** System-Default, wenn der Mandant nichts Abweichendes gesetzt hat. */
export const DEFAULT_AI_ASSIST_MODE: AiAssistMode = "draft";

export async function getTenantAiAssistMode(
  supabase: SupabaseClient,
  tenantId: string
): Promise<AiAssistMode> {
  const { data, error } = await supabase
    .from("tenant_settings")
    .select("ai_assist_mode")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  // Fehlende Zeile ODER Lesefehler => System-Default. Bewusst nicht 'forbidden':
  // ein Infrastrukturproblem darf sich nicht als „KI ist fuer diese Firma nicht
  // aktiviert" tarnen. Egress ist unabhaengig davon abgesichert
  // (isInternalLlmHost im Chat-Route-Handler).
  if (error || !data) return DEFAULT_AI_ASSIST_MODE;

  const mode = (data as { ai_assist_mode?: string | null }).ai_assist_mode;
  if (mode === "forbidden" || mode === "draft" || mode === "auto") return mode;
  return DEFAULT_AI_ASSIST_MODE;
}

/** KI darf Entwuerfe erzeugen, wenn Modus nicht 'forbidden' ist. */
export function isAiDraftingEnabled(mode: AiAssistMode): boolean {
  return mode === "draft" || mode === "auto";
}
