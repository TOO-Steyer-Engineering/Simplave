/**
 * Atlas-Router: klassifiziert jede Nutzernachricht in einen Antwortpfad.
 */

import type { AtlasDomain } from "@/lib/ai/atlas-domains";
import {
  ATLAS_QUERY_RE,
  detectAtlasResearchIntent,
  domainsToLoad,
  resolveAtlasDomains,
} from "@/lib/ai/atlas-domains";
import { isContactListQuery, isContactLookupMessage } from "@/lib/ai/atlas-contact-search";
import { searchAtlasNavigation } from "@/lib/ai/atlas-navigation-catalog";
import { detectDunningIntent } from "@/lib/ai/dunning-intent";
import { detectDocumentIntent } from "@/lib/ai/document-task-schemas";

const SETTINGS_RE =
  /(einstellung|einstellungen|setting|konfigur|konfiguration|wo finde|wo stell|wie stell|ändern|aendern|umstellen)/i;
const AUTOMATION_RE = /(automation|automatisierung|workflow|n8n|node-?red|trigger)/i;

export type AtlasRouteKind =
  | "contact_lookup"
  | "contact_directory"
  | "navigation"
  | "research"
  | "dunning_create"
  | "document_create"
  | "llm";

export type AtlasRoute = {
  kind: AtlasRouteKind;
  domains: AtlasDomain[];
  navigationQuery?: string;
};

export function routeAtlasMessage(message: string): AtlasRoute {
  const text = message.trim();
  const domains = resolveAtlasDomains(text);

  const dunning = detectDunningIntent(text);
  if (dunning?.kind === "create") {
    return { kind: "dunning_create", domains: ["dunning"] };
  }

  const research = detectAtlasResearchIntent(text);
  if (isContactListQuery(text)) {
    return { kind: "contact_directory", domains: [] };
  }

  if (research) {
    return { kind: "research", domains: research.domains };
  }

  const docType = detectDocumentIntent(text);
  if (docType && /(erstell|anleg|schreib|mach|neue?s?|vorbereit|generier|bitte)/i.test(text)) {
    return { kind: "document_create", domains: [] };
  }

  if (isContactLookupMessage(text)) {
    return { kind: "contact_lookup", domains: ["hr", ...domainsToLoad(domains)] };
  }

  const navHits = searchAtlasNavigation(text, 1);
  if ((SETTINGS_RE.test(text) || AUTOMATION_RE.test(text)) && navHits.length > 0 && !ATLAS_QUERY_RE.test(text)) {
    return { kind: "navigation", domains: ["overview"], navigationQuery: text };
  }

  if (SETTINGS_RE.test(text) || AUTOMATION_RE.test(text)) {
    return { kind: "navigation", domains: ["overview"], navigationQuery: text };
  }

  if (navHits.length > 0 && /(wo|wie|pfad|menü|menu|navig)/i.test(text)) {
    return { kind: "navigation", domains: [], navigationQuery: text };
  }

  return {
    kind: "llm",
    domains: domainsToLoad(domains.size > 0 ? domains : new Set(["overview"])),
  };
}
