/**
 * Atlas Intent-Klassifikation (heuristisch + LLM).
 */

import type { AtlasDomain } from "@/lib/ai/atlas-domains";
import type { DocumentTaskType } from "@/lib/ai/document-task-types";
import type { AtlasRouteKind } from "@/lib/ai/atlas-router";

export type AtlasIntentSource = "heuristic" | "llm";

export type AtlasClassifiedIntent = {
  kind: AtlasRouteKind;
  domains: AtlasDomain[];
  navigationQuery?: string;
  documentType?: DocumentTaskType;
  customerName?: string;
  dunningLevel?: number;
  contactQuery?: string;
  confidence: number;
  source: AtlasIntentSource;
};

export const ATLAS_LLM_INTENT_KINDS = [
  "research",
  "document_create",
  "dunning_create",
  "contact_lookup",
  "contact_directory",
  "navigation",
  "module_help",
  "general_chat",
] as const;

export type AtlasLlmIntentKind = (typeof ATLAS_LLM_INTENT_KINDS)[number];

export type AtlasLlmIntentPayload = {
  intent: AtlasLlmIntentKind;
  domains?: string[];
  document_type?: DocumentTaskType | null;
  customer_name?: string | null;
  dunning_level?: number | null;
  contact_query?: string | null;
  confidence?: number;
};
