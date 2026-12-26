/**
 * Heuristische Atlas-Intent-Klassifikation mit Confidence-Score.
 */

import type { AtlasDomain } from "@/lib/ai/atlas-domains";
import { detectAtlasResearchIntent, resolveAtlasDomains } from "@/lib/ai/atlas-domains";
import { extractContactSearchQuery, isContactListQuery } from "@/lib/ai/atlas-contact-search";
import { detectDunningIntent } from "@/lib/ai/dunning-intent";
import { detectDocumentIntent, isCancelIntent, isDocumentStatusQuery } from "@/lib/ai/document-task-schemas";
import type { AtlasClassifiedIntent } from "@/lib/ai/atlas-intent-types";
import { routeAtlasMessage, type AtlasRoute } from "@/lib/ai/atlas-router";

const CYRILLIC_RE = /[\u0400-\u04FF]/;
const LATIN_NON_GERMAN_RE =
  /\b(are|there|any|show|list|open|pending|urgent|outstanding|invoice|invoices|dunning|overdue|customer|vendor)\b/i;

export function classifyAtlasIntentHeuristic(message: string): AtlasClassifiedIntent {
  const route = routeAtlasMessage(message);
  const domains = route.domains.length > 0 ? route.domains : [...resolveAtlasDomains(message)];
  const confidence = scoreHeuristicConfidence(message, route);

  return {
    kind: route.kind,
    domains,
    navigationQuery: route.navigationQuery,
    confidence,
    source: "heuristic",
  };
}

function scoreHeuristicConfidence(message: string, route: AtlasRoute): number {
  const text = message.trim();
  if (!text) return 0;

  if (route.kind === "research" && detectAtlasResearchIntent(text)) return 0.92;
  if (route.kind === "contact_directory" && isContactListQuery(text)) return 0.9;
  if (route.kind === "dunning_create" && detectDunningIntent(text)?.kind === "create") return 0.88;
  if (route.kind === "navigation") return 0.85;

  if (route.kind === "document_create") {
    if (isDocumentStatusQuery(text)) return 0.2;
    if (detectDocumentIntent(text)) return 0.85;
    return 0.35;
  }

  if (route.kind === "contact_lookup") {
    const query = extractContactSearchQuery(text);
    if (query && query.length >= 3) return 0.82;
    return 0.4;
  }

  if (route.kind === "llm") {
    if (CYRILLIC_RE.test(text) || LATIN_NON_GERMAN_RE.test(text)) return 0.25;
    const domains = resolveAtlasDomains(text);
    if (domains.size > 0) return 0.45;
    return 0.3;
  }

  return 0.5;
}

/**
 * A2: LLM ist die primäre Intent-Quelle. Nur wasserdichte Heuristik-Treffer
 * (bestätigte Recherche 0.92, Kontaktlisten 0.9) überspringen den LLM-Roundtrip —
 * der schnelle Vorfilter. Alles andere klassifiziert das LLM; die Heuristik
 * bleibt Sicherheitsnetz, wenn das LLM nicht antwortet (resolveAtlasIntent).
 */
export function shouldUseLlmIntentClassifier(
  message: string,
  heuristic: AtlasClassifiedIntent,
): boolean {
  const text = message.trim();
  if (!text) return false;
  if (heuristic.confidence >= 0.9 && heuristic.kind !== "llm") return false;
  return true;
}

/** Nutzer wechselt während Dokument-Task das Thema (Recherche, Navigation, …). */
export function isLikelyDocumentTaskTopicChange(message: string): boolean {
  const text = message.trim();
  if (!text) return false;
  if (isCancelIntent(text)) return true;
  if (isDocumentStatusQuery(text)) return true;
  if (detectAtlasResearchIntent(text)) return true;
  if (isContactListQuery(text)) return true;
  if (detectDunningIntent(text)?.kind === "query") return true;

  const route = routeAtlasMessage(text);
  return (
    route.kind === "navigation" ||
    route.kind === "contact_directory" ||
    route.kind === "dunning_create"
  );
}

export function mergeDomains(
  primary: AtlasDomain[],
  secondary: AtlasDomain[] | undefined,
): AtlasDomain[] {
  const merged = new Set<AtlasDomain>([...primary, ...(secondary ?? [])]);
  return [...merged];
}
