import {
  EINSATZ_L3_LEGACY_ROUTES,
  FINANZEN_L3_LEGACY_ROUTES,
  LAGER_L3_LEGACY_ROUTES,
  PARTNER_L3_LEGACY_ROUTES,
  PERSONAL_L3_LEGACY_ROUTES,
  VERTRIEB_L3_LEGACY_ROUTES,
} from "@/lib/nav/module-hub-tabs";
import { Routes } from "@/lib/routes";
import {
  GLOBAL_SEARCH_KIND_ORDER,
  type GlobalSearchEntityKind,
  listHrefForKind,
} from "./global-search-kinds";
import { parseProjectSearchScope } from "./project-search-scope";

export type GlobalSearchRouteContext =
  | { type: "kind"; kind: GlobalSearchEntityKind }
  | { type: "thisList"; listHref: string }
  | { type: "project"; projectId: string }
  | { type: "none" };

type RouteRuleCtx =
  | { type: "kind"; kind: GlobalSearchEntityKind }
  | { type: "thisList" };

export type GlobalSearchRouteRule = {
  prefix: string;
  ctx: RouteRuleCtx;
};

export type GlobalSearchRouteSearchParams = {
  get(name: string): string | null;
};

const EXTRA_KIND_PREFIXES: Array<{ prefix: string; kind: GlobalSearchEntityKind }> = [
  { prefix: "/dashboard/projects/favorites", kind: "project" },
  { prefix: "/dashboard/projects/recent", kind: "project" },
  { prefix: "/settings/modules/finance/sequences", kind: "sequence" },
  { prefix: "/settings/modules/hr/sequences", kind: "sequence" },
  { prefix: "/settings/modules/projects/sequences", kind: "sequence" },
];

const THIS_LIST_PREFIXES: readonly string[] = [
  "/dashboard/finance/finance-core-vendor-payment-reporting",
  "/dashboard/finance/finance-core-vendor-payment-runs",
  "/dashboard/finance/finance-core-payment-confirmations",
  "/dashboard/finance/finance-core-proforma-invoices",
  "/dashboard/finance/finance-core-expense-receipts",
  "/dashboard/finance/finance-core-accounts-payable",
  "/dashboard/finance/employee-payment-run-visibility",
  "/dashboard/finance/actual-families-comparison",
  "/dashboard/finance/receivables-reporting",
  "/dashboard/finance/finance-core-audit",
  "/dashboard/finance/finance-core-dunning",
  "/dashboard/finance/finance-core-receipts",
  "/dashboard/finance/employee-payment-runs",
  "/dashboard/projects/reports/milestones",
  "/dashboard/projects/reports/status",
  "/dashboard/finance/ap-liabilities-steering",
  "/dashboard/finance/document-registry",
  "/dashboard/finance/budget-vs-actual",
  "/dashboard/finance/open-items",
  "/dashboard/finance/belegscan",
  "/dashboard/finance/payments",
  "/dashboard/finance/documents",
  "/dashboard/finance/plan-budget",
  "/dashboard/crm/pipeline",
  "/dashboard/finance/steering",
  "/dashboard/finance/datev-export",
  "/dashboard/hr/hr-core-contract-types",
  "/dashboard/hr/hr-core-documents",
  "/dashboard/hr/hr-core-projects",
  "/dashboard/hr/hr-core-payroll",
  "/dashboard/inventory/reservations",
  "/dashboard/inventory/movements",
  "/dashboard/inventory/transfers",
  "/dashboard/projects/members",
  "/dashboard/inventory/counts",
  "/dashboard/inventory/stock",
  "/settings/integrations/automations/runs",
  "/settings/templates/variables",
  "/settings/modules/finance/sites",
];

/** Module hubs that embed lists via `?tab=` — resolve to the legacy list path. */
const HUB_TAB_LEGACY_ROUTES: ReadonlyArray<{
  root: string;
  legacyByTab: Readonly<Record<string, string>>;
}> = [
  { root: Routes.finance.sales, legacyByTab: VERTRIEB_L3_LEGACY_ROUTES },
  { root: Routes.finance.partners, legacyByTab: PARTNER_L3_LEGACY_ROUTES },
  { root: Routes.finance.root, legacyByTab: FINANZEN_L3_LEGACY_ROUTES },
  { root: Routes.inventory.root, legacyByTab: LAGER_L3_LEGACY_ROUTES },
  { root: Routes.hr.root, legacyByTab: PERSONAL_L3_LEGACY_ROUTES },
  { root: Routes.planning.root, legacyByTab: EINSATZ_L3_LEGACY_ROUTES },
];

function buildRouteRules(): GlobalSearchRouteRule[] {
  const seenPrefixes = new Set<string>();
  const rules: GlobalSearchRouteRule[] = [];

  const addRule = (prefix: string, ctx: RouteRuleCtx) => {
    if (seenPrefixes.has(prefix)) return;
    seenPrefixes.add(prefix);
    rules.push({ prefix, ctx });
  };

  for (const kind of GLOBAL_SEARCH_KIND_ORDER) {
    addRule(listHrefForKind(kind), { type: "kind", kind });
  }

  for (const { prefix, kind } of EXTRA_KIND_PREFIXES) {
    addRule(prefix, { type: "kind", kind });
  }

  for (const prefix of THIS_LIST_PREFIXES) {
    addRule(prefix, { type: "thisList" });
  }

  return rules.sort((a, b) => b.prefix.length - a.prefix.length);
}

export const ROUTE_RULES: GlobalSearchRouteRule[] = buildRouteRules();

function matchesRoutePrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Map module-hub `?tab=` to the embedded list path (same routes as hub legacy embeds).
 * Returns null when the path is not a hub root or the tab is unknown / self-referential.
 */
export function resolveHubLegacyListPath(
  pathname: string,
  tab: string | null | undefined,
): string | null {
  if (!tab) return null;
  for (const hub of HUB_TAB_LEGACY_ROUTES) {
    if (pathname !== hub.root) continue;
    const legacy = hub.legacyByTab[tab];
    if (!legacy || legacy === pathname) return null;
    return legacy;
  }
  return null;
}

function matchRouteRules(
  pathname: string,
  listHrefForThisList: string,
): GlobalSearchRouteContext {
  for (const rule of ROUTE_RULES) {
    if (!matchesRoutePrefix(pathname, rule.prefix)) continue;
    if (rule.ctx.type === "kind") {
      return { type: "kind", kind: rule.ctx.kind };
    }
    return { type: "thisList", listHref: listHrefForThisList };
  }
  return { type: "none" };
}

export function resolveGlobalSearchRouteContext(
  pathname: string,
  searchParams?: GlobalSearchRouteSearchParams | null,
): GlobalSearchRouteContext {
  const projectId = parseProjectSearchScope(pathname);
  if (projectId) return { type: "project", projectId };

  const tab = searchParams?.get("tab") ?? null;
  const hubLegacy = resolveHubLegacyListPath(pathname, tab);
  if (hubLegacy) {
    // Keep the live hub URL for "Diese Liste", so show-in-list stays on the tabbed surface.
    return matchRouteRules(hubLegacy, pathname);
  }
  return matchRouteRules(pathname, pathname);
}
