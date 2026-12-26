import "server-only";

import {
  classifyAtlasIntentHeuristic,
  isLikelyDocumentTaskTopicChange,
  shouldUseLlmIntentClassifier,
} from "@/lib/ai/atlas-intent-heuristic";
import { classifyAtlasIntentWithLlm } from "@/lib/ai/atlas-intent-llm.server";
import type { AtlasClassifiedIntent } from "@/lib/ai/atlas-intent-types";

/**
 * Hybride Intent-Auflösung: LLM primär, Heuristik = Vorfilter + Sicherheitsnetz.
 */
export async function resolveAtlasIntent(
  message: string,
  options?: { activeDocumentTask?: boolean },
): Promise<AtlasClassifiedIntent> {
  if (options?.activeDocumentTask && !isLikelyDocumentTaskTopicChange(message)) {
    return {
      kind: "document_create",
      domains: [],
      confidence: 0.95,
      source: "heuristic",
    };
  }

  const heuristic = classifyAtlasIntentHeuristic(message);

  if (!shouldUseLlmIntentClassifier(message, heuristic)) {
    return heuristic;
  }

  const llm = await classifyAtlasIntentWithLlm(message, {
    activeDocumentTask: options?.activeDocumentTask,
  });
  // Sicherheitsnetz: LLM aus/Timeout/Parse-Fehler → Heuristik wie bisher.
  if (!llm) return heuristic;

  // A2: LLM ist primäre Quelle. Einzige Ausnahme (Netz gegen Unterklassifikation):
  // LLM stuft als general_chat ein, obwohl die Heuristik einen konkreten Intent sicher erkannt hat.
  if (llm.kind === "llm" && heuristic.kind !== "llm" && heuristic.confidence >= 0.8) {
    return heuristic;
  }

  return llm;
}

const CANCEL_KINDS = new Set([
  "research",
  "navigation",
  "contact_lookup",
  "contact_directory",
  "dunning_create",
]);

/** Aktiver Dokument-Task soll abgebrochen werden, wenn Nutzer recherchiert statt fortsetzt. */
export function shouldCancelDocumentTask(
  intent: AtlasClassifiedIntent,
  hasActiveDocumentTask: boolean,
  message: string,
): boolean {
  if (!hasActiveDocumentTask) return false;
  if (intent.kind === "document_create") return false;
  if (CANCEL_KINDS.has(intent.kind)) return true;
  return isLikelyDocumentTaskTopicChange(message);
}
