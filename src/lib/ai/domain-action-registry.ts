/**
 * Domänen-neutrale Aktions-Registry für Atlas.
 *
 * Jede Domäne meldet einen Provider an (Lese-Zeilen → klickbare Buttons).
 * Dieser Kern ist rein (kein DB-Zugriff) und daher voll unit-testbar; die
 * konkreten Provider mit Supabase-Zugriff leben in
 * `domain-action-providers.server.ts`.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AtlasDomain } from "@/lib/ai/atlas-domains";
import type { AtlasBriefingAction, AtlasFollowUpContext } from "@/lib/ai/atlas-follow-up";

export type DomainActionProvider = {
  /** Stabile Kennung (Debug/Logging). */
  id: string;
  /** Domäne, die diesen Provider aktiviert (zusätzlich immer `overview`). */
  domain: AtlasDomain;
  /** Kleinere Zahl = früher in der Button-Liste. */
  priority: number;
  /** false = nur bei explizit angefragter Domäne, nicht im Overview-Briefing. */
  includeInOverview?: boolean;
  /** Lädt die klickbaren Aktionen dieser Domäne. */
  load: (supabase: SupabaseClient, tenantId: string) => Promise<AtlasBriefingAction[]>;
};

/**
 * Wählt die aktiven Provider für die angefragten Domänen (oder alle bei
 * `overview`) und sortiert sie stabil nach `priority`.
 */
export function selectProviders(
  providers: DomainActionProvider[],
  domains: AtlasDomain[],
): DomainActionProvider[] {
  const wantsOverview = domains.includes("overview");
  return providers
    .filter((p) => (wantsOverview && p.includeInOverview !== false) || domains.includes(p.domain))
    .sort((a, b) => a.priority - b.priority);
}

/**
 * Flacht die (bereits nach Priorität geordneten) Aktionsgruppen ab, kappt auf
 * `cap` und bestimmt den primären Follow-up.
 *
 * `open_dialog`-Follow-ups scheiden als primärer Follow-up aus: Der "Ja"-Antwort-Pfad
 * läuft server-seitig (synthetische Nachricht → Chat-Endpunkt) und kann keinen
 * Client-Dialog öffnen. Ein open_dialog-Primär-Follow-up würde ein totes
 * "antworten Sie mit Ja"-Angebot erzeugen. Die Buttons selbst bleiben unberührt —
 * dieser Guard betrifft nur den impliziten Zustimmungs-Pfad.
 */
export function orderAndCapActions(
  actionGroups: AtlasBriefingAction[][],
  cap: number,
): { actions: AtlasBriefingAction[]; primaryFollowUp: AtlasFollowUpContext | null } {
  const actions = actionGroups.flat().slice(0, cap);
  const primaryFollowUp =
    actions.find((a) => a.followUp.kind !== "open_dialog" && a.followUp.kind !== "navigate")
      ?.followUp ?? null;
  return { actions, primaryFollowUp };
}
