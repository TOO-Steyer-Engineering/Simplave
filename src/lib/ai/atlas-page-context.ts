/**
 * Seitensicht: Atlas weiß, auf welcher Route der Nutzer steht.
 */

import {
  ATLAS_CAPABILITIES,
  type AtlasCapability,
} from "@/lib/ai/atlas-capability-catalog";
import type { AtlasDomain } from "@/lib/ai/atlas-domains";

export type AtlasPageContext = {
  pathname: string;
  entityId?: string;
};

const ENTITY_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function extractEntityIdFromPath(pathname: string): string | undefined {
  const last = pathname.split("/").filter(Boolean).pop();
  return last && ENTITY_ID_RE.test(last) ? last : undefined;
}

export function parseAtlasPageContext(raw: unknown): AtlasPageContext | null {
  if (!raw || typeof raw !== "object") return null;
  const pathname = (raw as { pathname?: unknown }).pathname;
  if (typeof pathname !== "string" || !pathname.trim()) return null;
  const entityId = (raw as { entityId?: unknown }).entityId;
  return {
    pathname: pathname.trim(),
    ...(typeof entityId === "string" && entityId.trim() ? { entityId: entityId.trim() } : {}),
  };
}

export function resolveCapabilityForPath(pathname: string): AtlasCapability | null {
  const path = pathname.split("?")[0] ?? pathname;
  const visible = ATLAS_CAPABILITIES.filter((c) => !c.hidden);
  const exact = visible.find((c) => c.path === path);
  if (exact) return exact;

  const prefixHits = visible
    .filter((c) => path === c.path || path.startsWith(`${c.path}/`))
    .sort((a, b) => b.path.length - a.path.length);
  return prefixHits[0] ?? null;
}

export function suggestedStepsForPath(pathname: string, limit = 4): AtlasCapability[] {
  const current = resolveCapabilityForPath(pathname);
  if (!current) return [];
  return ATLAS_CAPABILITIES.filter(
    (c) =>
      !c.hidden &&
      c.sidebarSectionId === current.sidebarSectionId &&
      c.path !== current.path,
  ).slice(0, limit);
}

/**
 * Allgemeine Übersicht auf einer Modul-Seite wird zur Domäne dieser Seite.
 * Explizite andere Domänen (z. B. Rechnungen auf der Lead-Seite) bleiben.
 */
export function refineResearchDomainsForPage(
  domains: AtlasDomain[],
  pageDomain: AtlasDomain | undefined,
): AtlasDomain[] {
  if (!pageDomain || pageDomain === "overview") return domains;
  if (domains.includes(pageDomain) && !domains.includes("overview")) return domains;
  if (domains.includes("overview") || domains.length === 0) {
    return [pageDomain];
  }
  return domains;
}

export function domainForPathname(pathname: string): AtlasDomain | undefined {
  return resolveCapabilityForPath(pathname)?.domain;
}

export function formatPageContextBlock(ctx: AtlasPageContext): string {
  const current = resolveCapabilityForPath(ctx.pathname);
  if (!current) {
    return `SEITE: ${ctx.pathname}`;
  }
  const steps = suggestedStepsForPath(ctx.pathname, 3);
  const next = steps.length
    ? ["Typische nächste Schritte:", ...steps.map((s) => `- ${s.label} → ${s.path}`)]
    : current.steps.map((step, i) => `${i + 1}. ${step}`);
  return [
    `SEITE: ${current.label} (${current.path})`,
    current.hint,
    ctx.entityId ? `Aktive Entität: ${ctx.entityId}` : null,
    "",
    ...next,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}
