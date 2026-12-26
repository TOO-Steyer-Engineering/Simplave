/** Dashboard und Projekte sind flache L1-Links; Meine Arbeit · Unternehmen bleiben Accordion-L1. */
export const ARNI_L1_IDS = ["dashboard", "meine-arbeit", "projekte", "unternehmen"] as const;
export type ArniL1Id = (typeof ARNI_L1_IDS)[number];

/** Query-Flag: geteilte Alltagspfade als Unternehmen-Kontext (nicht Meine Arbeit). */
export const ARNI_UNTERNEHMEN_CTX = "unternehmen";

/** Hängt `?ctx=unternehmen` an (oder ersetzt vorhandenes ctx). */
export function withUnternehmenNavCtx(href: string): string {
  const q = href.indexOf("?");
  const path = q >= 0 ? href.slice(0, q) : href;
  const params = new URLSearchParams(q >= 0 ? href.slice(q + 1) : "");
  params.set("ctx", ARNI_UNTERNEHMEN_CTX);
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

export const PROJECT_L3_TABS = [
  "overview",
  "aufgaben",
  "meilensteine",
  "zeiterfassung",
  "kalender",
  "wiki",
  "dateien",
  "bautagebuch",
  "massnahmen",
  "uebergaben",
  "berichte",
  "mitglieder",
  "organigram",
  "admin",
] as const;
export type ProjectL3Tab = (typeof PROJECT_L3_TABS)[number];
export const DEFAULT_PROJECT_L3_TAB: ProjectL3Tab = "overview";

/** Dashboard liegt als eigener L1-Punkt; kein L2 „Übersicht“ mehr unter Meine Arbeit. */
export const MEINE_ARBEIT_L2_IDS: readonly string[] = [
  "aufgaben",
  "email",
  "zeiterfassung",
  "kalender",
  "wiki",
  "dateien",
];

/** Firmen-Sheet ohne Dashboard-/Projektliste-Doppelung und ohne Duplikate zu Meine Arbeit. */
export const UNTERNEHMEN_SHEET_L2_IDS: readonly string[] = [
  "organigram",
];

export const UNTERNEHMEN_MODULE_L2_IDS: readonly string[] = [
  "partner",
  "vertrieb",
  "finanzen",
  "lager",
  "personal",
  "einsatz",
];

const PROJECT_KILL_ROUTE_PREFIXES = ["change-risk", "reports", "compliance", "plus"] as const;

export function resolveContextTab<T extends string>(
  raw: string | null | undefined,
  allowed: readonly T[],
  fallback: T,
): T {
  if (raw != null && (allowed as readonly string[]).includes(raw)) {
    return raw as T;
  }
  return fallback;
}

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.replace(/\/+$/, "");
  }
  return pathname;
}

export function mapProjectPathToTab(
  pathname: string,
  projectId: string,
): { tab: ProjectL3Tab } | { redirectToOverview: true } | null {
  const normalized = normalizePathname(pathname);
  const base = `/dashboard/projects/${projectId}`;

  if (normalized === base) {
    return { tab: "overview" };
  }

  const prefix = `${base}/`;
  if (!normalized.startsWith(prefix)) {
    return null;
  }

  const suffix = normalized.slice(prefix.length);
  const firstSegment = suffix.split("/")[0] ?? "";

  if (PROJECT_KILL_ROUTE_PREFIXES.includes(firstSegment as (typeof PROJECT_KILL_ROUTE_PREFIXES)[number])) {
    return { redirectToOverview: true };
  }

  if (suffix === "work/aufgaben" || suffix.startsWith("work/aufgaben/")) {
    return { tab: "aufgaben" };
  }

  if (suffix === "plan/meilensteine" || suffix.startsWith("plan/meilensteine/")) {
    return { tab: "meilensteine" };
  }

  if (suffix === "work/zeiterfassung" || suffix.startsWith("work/zeiterfassung/")) {
    return { tab: "zeiterfassung" };
  }

  if (suffix === "members" || suffix.startsWith("members/")) {
    return { tab: "mitglieder" };
  }

  if (suffix === "commercials" || suffix.startsWith("commercials/")) {
    return { tab: "admin" };
  }

  if (suffix === "docs" || suffix.startsWith("docs/")) {
    return { tab: "dateien" };
  }

  if (suffix === "plan") {
    return { tab: "kalender" };
  }

  if (suffix.startsWith("plan/")) {
    return { tab: "overview" };
  }

  return null;
}

export function projectCanonicalHref(projectId: string, tab: ProjectL3Tab): string {
  return `/dashboard/projects/${projectId}?tab=${tab}`;
}
