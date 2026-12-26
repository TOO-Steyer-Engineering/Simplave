/**
 * Optionales Tool-Calling über die bestehende Registry — kein freier Agent-Loop.
 * Jedes Tool ist HITL-fähig und nur lesend oder öffnet einen Dialog.
 */

import { detectAtlasAnalyticsIntent } from "@/lib/ai/atlas-analytics";
import { isTitleSearchQuery } from "@/lib/ai/atlas-title-search";

export type AtlasToolId = "title_search" | "analytics" | "navigate" | "research";

export type AtlasToolMatch = {
  id: AtlasToolId;
  reason: string;
};

export function selectAtlasTools(message: string): AtlasToolMatch[] {
  const tools: AtlasToolMatch[] = [];
  if (isTitleSearchQuery(message)) {
    tools.push({ id: "title_search", reason: "Titel-Suche in Notizen/Dateien/Mail" });
  }
  if (detectAtlasAnalyticsIntent(message)) {
    tools.push({ id: "analytics", reason: "gezählte Auswertung" });
  }
  if (/(wo|wie|pfad|menü|menu)/i.test(message)) {
    tools.push({ id: "navigate", reason: "Seite finden" });
  }
  if (/(welche|was|offen|liste|zeig)/i.test(message)) {
    tools.push({ id: "research", reason: "Domänen-Snapshot" });
  }
  return tools;
}
