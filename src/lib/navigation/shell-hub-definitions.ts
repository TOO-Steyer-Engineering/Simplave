import { Routes } from "@/lib/routes";
import { SETTINGS_NAV_COMPANY_TAB_ORDER } from "@/lib/settings/settings-nav";
import {
  FINANCE_NAV_TREE_CORE_ORDER,
  FINANCE_NAV_TREE_OPERATIONS_ORDER,
  FINANCE_NAV_TREE_PLAN_BUDGET_ORDER,
  FINANCE_NAV_TREE_SALES_ORDER,
} from "@/lib/finance/finance-core-nav";
import { PROJECT_REPORTS_HUB_TAB_ROUTES, PROJECT_REPORTS_NAV_ALL_ORDER } from "@/lib/projects/projects-reports-nav";

/** Stabiler Schlüssel pro Hub — wird in Storage/Cookies als `lastOpenRoute` referenziert. */
export type ShellHubId =
  | "finance.core"
  | "finance.planBudget"
  | "finance.sales"
  | "finance.operations"
  | "finance.documents"
  | "finance.control"
  | "projects.reports"
  | "company"
  | `settings.${string}`;

export type ShellHubDefinition = {
  id: ShellHubId;
  /** Sidebar-/Gruppeneinstieg — exakter Treffer löst ggf. Redirect aus. */
  landingRoute: string;
  /** Erster Menubar-Tab, wenn noch keine `lastOpenRoute` gespeichert ist. */
  defaultRoute: string;
  /** Alle Routen des Hubs (inkl. Detailpfade über Präfix-Match). */
  memberRoutes: readonly string[];
  /** Hub-Landing ist Platzhalter → sofort auf `lastOpenRoute` oder `defaultRoute`. */
  redirectOnLanding: boolean;
};

const FINANCE_DOCUMENTS_MEMBER_ROUTES = [
  Routes.finance.documents,
  `${Routes.finance.documents}/inbox`,
  `${Routes.finance.documents}/operations`,
  Routes.finance.deliveryNotes,
  Routes.finance.proformaInvoices,
  Routes.finance.receipts,
  Routes.finance.expenseReceipts,
  Routes.finance.paymentConfirmations,
] as const;

const FINANCE_CONTROL_MEMBER_ROUTES = [
  Routes.finance.control,
  Routes.finance.documentRegistry,
  Routes.finance.audit,
  Routes.finance.vendorPaymentRuns,
  Routes.finance.vendorPaymentReporting,
  Routes.finance.customFields,
] as const;

const COMPANY_MEMBER_ROUTES = [
  Routes.company.overview,
  ...SETTINGS_NAV_COMPANY_TAB_ORDER,
] as const;

/** Kanonische Hub-Definitionen für Shell-Menubar-Bereiche. */
export const SHELL_HUB_DEFINITIONS: readonly ShellHubDefinition[] = [
  {
    id: "finance.core",
    landingRoute: Routes.finance.steering,
    defaultRoute: Routes.finance.steering,
    memberRoutes: FINANCE_NAV_TREE_CORE_ORDER,
    redirectOnLanding: false,
  },
  {
    id: "finance.planBudget",
    landingRoute: Routes.finance.planBudget,
    defaultRoute: Routes.finance.planBudget,
    memberRoutes: FINANCE_NAV_TREE_PLAN_BUDGET_ORDER,
    redirectOnLanding: false,
  },
  {
    id: "finance.sales",
    landingRoute: Routes.finance.sales,
    defaultRoute: Routes.finance.offers,
    memberRoutes: FINANCE_NAV_TREE_SALES_ORDER,
    /** Arni Task 8: /sales is the Vertrieb L3 hub (`?tab=`), not a shell redirect. */
    redirectOnLanding: false,
  },
  {
    id: "finance.operations",
    landingRoute: Routes.finance.receivablesReporting,
    defaultRoute: Routes.finance.receivablesReporting,
    memberRoutes: FINANCE_NAV_TREE_OPERATIONS_ORDER,
    redirectOnLanding: false,
  },
  {
    id: "finance.documents",
    landingRoute: Routes.finance.documents,
    defaultRoute: Routes.finance.deliveryNotes,
    memberRoutes: FINANCE_DOCUMENTS_MEMBER_ROUTES,
    redirectOnLanding: false,
  },
  {
    id: "finance.control",
    landingRoute: Routes.finance.control,
    defaultRoute: Routes.finance.documentRegistry,
    memberRoutes: FINANCE_CONTROL_MEMBER_ROUTES,
    redirectOnLanding: true,
  },
  {
    id: "company",
    landingRoute: Routes.company.overview,
    defaultRoute: Routes.company.profile,
    memberRoutes: COMPANY_MEMBER_ROUTES,
    /** Admin L3-Hub auf overview (Task 9) — kein Soft-Redirect mehr. */
    redirectOnLanding: false,
  },
  {
    id: "projects.reports",
    landingRoute: Routes.projects.reports,
    defaultRoute: Routes.projects.reportsStatus,
    memberRoutes: PROJECT_REPORTS_HUB_TAB_ROUTES,
    redirectOnLanding: true,
  },
];

const SHELL_HUB_BY_ID = new Map<string, ShellHubDefinition>(
  SHELL_HUB_DEFINITIONS.map((hub) => [hub.id, hub]),
);

export function getShellHubDefinition(hubId: ShellHubId): ShellHubDefinition | undefined {
  return SHELL_HUB_BY_ID.get(hubId);
}

export function buildSettingsShellHubDefinition(
  groupKey: string,
  memberRoutes: readonly string[],
  defaultRoute: string,
): ShellHubDefinition {
  return {
    id: `settings.${groupKey}` as ShellHubId,
    landingRoute: memberRoutes[0] ?? defaultRoute,
    defaultRoute,
    memberRoutes,
    redirectOnLanding: false,
  };
}

export function isPathInShellHub(pathname: string, hub: ShellHubDefinition): boolean {
  return hub.memberRoutes.some((route) => {
    if (pathname === route) return true;
    // Hub-Platzhalter (z. B. /projects/reports) nicht als Präfix für alle Unterpfade —
    // sonst gelten entfernte/legacy Routen wie budget-vs-ist noch als gültige lastOpenRoute.
    if (route === hub.landingRoute && hub.redirectOnLanding) return false;
    if (route !== "/" && pathname.startsWith(`${route}/`)) return true;
    return false;
  });
}

export function isShellHubLandingPath(pathname: string, hub: ShellHubDefinition): boolean {
  return pathname === hub.landingRoute;
}

export function findShellHubForPathname(pathname: string | null): ShellHubDefinition | undefined {
  if (!pathname) return undefined;
  return SHELL_HUB_DEFINITIONS.find((hub) => isPathInShellHub(pathname, hub));
}

export function resolveShellHubOpenRoute(
  hub: ShellHubDefinition,
  lastOpenRoute: string | null | undefined,
): string {
  if (lastOpenRoute && isPathInShellHub(lastOpenRoute, hub) && !isShellHubLandingPath(lastOpenRoute, hub)) {
    return lastOpenRoute;
  }
  return hub.defaultRoute;
}
