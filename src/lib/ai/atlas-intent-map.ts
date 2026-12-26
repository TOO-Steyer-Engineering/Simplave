import type { AtlasDomain } from "@/lib/ai/atlas-domains";
import { domainsToLoad, resolveAtlasDomains } from "@/lib/ai/atlas-domains";
import { mergeDomains } from "@/lib/ai/atlas-intent-heuristic";
import type { AtlasClassifiedIntent, AtlasLlmIntentPayload } from "@/lib/ai/atlas-intent-types";
import type { AtlasRouteKind } from "@/lib/ai/atlas-router";
import type { DocumentTaskType } from "@/lib/ai/document-task-types";

const VALID_DOMAINS = new Set<AtlasDomain>([
  "overview",
  "projects",
  "offers",
  "orders",
  "deliveries",
  "invoices",
  "dunning",
  "credit_notes",
  "procurement",
  "hr",
  "files",
  "crm",
  "tasks",
  "notes",
  "mail",
  "calendar",
  "inventory",
  "documents",
  "receipt_scan",
]);

const VALID_DOC_TYPES = new Set<DocumentTaskType>(["offer", "order", "invoice", "credit_note"]);

function mapLlmKind(intent: string): AtlasRouteKind {
  switch (intent) {
    case "research":
      return "research";
    case "document_create":
      return "document_create";
    case "dunning_create":
      return "dunning_create";
    case "contact_lookup":
      return "contact_lookup";
    case "contact_directory":
      return "contact_directory";
    case "navigation":
      return "navigation";
    case "module_help":
      return "navigation";
    default:
      return "llm";
  }
}

function mapLlmDomains(payload: AtlasLlmIntentPayload, message: string): AtlasDomain[] {
  const fromLlm =
    payload.domains?.filter((d): d is AtlasDomain => VALID_DOMAINS.has(d as AtlasDomain)) ?? [];
  if (fromLlm.length > 0) {
    return domainsToLoad(new Set(fromLlm));
  }
  return domainsToLoad(resolveAtlasDomains(message));
}

export function mapLlmPayloadToIntent(
  payload: AtlasLlmIntentPayload,
  message: string,
): AtlasClassifiedIntent {
  const kind = mapLlmKind(payload.intent);
  const domains = mapLlmDomains(payload, message);
  const confidence =
    typeof payload.confidence === "number"
      ? Math.min(1, Math.max(0, payload.confidence))
      : 0.75;

  return {
    kind,
    domains: mergeDomains(domains, kind === "contact_lookup" ? ["hr"] : []),
    navigationQuery: kind === "navigation" ? message : undefined,
    documentType:
      payload.document_type && VALID_DOC_TYPES.has(payload.document_type)
        ? payload.document_type
        : undefined,
    customerName: payload.customer_name?.trim() || undefined,
    dunningLevel:
      typeof payload.dunning_level === "number" ? payload.dunning_level : undefined,
    contactQuery: payload.contact_query?.trim() || undefined,
    confidence,
    source: "llm",
  };
}
