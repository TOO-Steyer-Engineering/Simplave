/**
 * Management Layer Phase 2 — Foundation (kein Management-Screen, keine neuen KPIs).
 * Siehe docs/finance/FINANCE_MANAGEMENT_LAYER_PHASE_2_AUDIT.md,
 * docs/finance/FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md,
 * finance_management_layer_phase_2_foundation_implementation.json (v1.0.0).
 */

import { Routes } from "@/lib/routes";
import { FINANCE_VERTICAL_CORE_ORDER } from "./finance-core-nav";
import {
  filterSurfaceRole,
  type FinancePanelFilterKey,
  type FilterSurfaceRole,
} from "./finance-trend-comparison-foundation";

/** Explizit verbotene Top-Level-Management-Konzepte (keine UI-Strings). */
export const MANAGEMENT_LAYER_PROHIBITED_CONCEPT_IDS = [
  "net_liquidity_cross_domain",
  "working_capital",
  "coverage_ratio",
  "cross_domain_saldo",
  "headline_forecast_kpi",
  "budget_vs_actual_headline",
  "scenario_comparison_headline",
] as const;

export type ManagementLayerProhibitedConceptId = (typeof MANAGEMENT_LAYER_PROHIBITED_CONCEPT_IDS)[number];

export function isProhibitedManagementConceptId(id: string): id is ManagementLayerProhibitedConceptId {
  return (MANAGEMENT_LAYER_PROHIBITED_CONCEPT_IDS as readonly string[]).includes(id);
}

export type FinanceModuleManagementRole =
  | "management_entry_candidate"
  | "comparison_specialist"
  | "operational_drilldown"
  | "foundation_support";

/** Oberflächenstufe für spätere Management-IA (keine neue Route). */
export type ManagementModuleSurfaceLevel =
  | "top_level_primary"
  | "secondary_comparison"
  | "linked_drilldown_only";

/**
 * Bedingungen je Rolle (JSON: wann Top-Level, sekundär, nur Verlinkung).
 * `foundation_support`: Platzhalter für Doku-/Test-Hilfen ohne eigene Hub-Route im aktuellen Mapping.
 */
export const MANAGEMENT_ROLE_SURFACE_RULES: Record<
  FinanceModuleManagementRole,
  { readonly topLevelTauglich: boolean; readonly reasonCode: string }
> = {
  management_entry_candidate: {
    topLevelTauglich: true,
    reasonCode: "hub_entry_central_steering_trend_overview_modular_kpis_only",
  },
  comparison_specialist: {
    topLevelTauglich: false,
    reasonCode: "phase2_comparison_own_screen_boundary_copy_not_collapsed_management_truth",
  },
  operational_drilldown: {
    topLevelTauglich: false,
    reasonCode: "operational_lists_drilldown_linked_not_management_headline",
  },
  foundation_support: {
    topLevelTauglich: false,
    reasonCode: "supporting_artifacts_no_management_hub_without_product_rule",
  },
};

/** Rollen für bestehende Kern-Routen (IA: `FINANCE_NAV_TREE_CORE_ORDER` in der Sidebar). */
export const FINANCE_MODULE_MANAGEMENT_ROLE_BY_ROUTE: Readonly<Record<string, FinanceModuleManagementRole>> = {
  [Routes.finance.steering]: "management_entry_candidate",
  [Routes.finance.root]: "management_entry_candidate",
  [Routes.finance.openItems]: "operational_drilldown",
  [Routes.finance.payments]: "operational_drilldown",
  [Routes.finance.accountsPayable]: "operational_drilldown",
  [Routes.finance.apLiabilitiesSteering]: "operational_drilldown",
  [Routes.finance.vendorPaymentRuns]: "operational_drilldown",
};

/**
 * Kanonische Management-Einstiegsreihenfolge — **identisch** mit `FINANCE_VERTICAL_CORE_ORDER` (`finance-core-nav.ts`).
 * Die Sidebar „Finanzkern“ ergänzt Expected/Management (`FINANCE_NAV_TREE_CORE_ORDER`).
 */
export const MANAGEMENT_ENTRY_ROUTE_PRIORITY: readonly string[] = FINANCE_VERTICAL_CORE_ORDER;

/** Kern-Hubs für die Management-Einstiegsliste — KPI-Übersicht + Steering Single-View (IA-Konsolidierung). */
export const MANAGEMENT_MANAGEMENT_ENTRY_HUB_ROUTES: readonly string[] = [
  Routes.finance.root,
  Routes.finance.steering,
] as const;

/** Deep-Dive-Ansichten — jetzt Steuerungs-`view`-Modi (keine eigenen Sidebar-Einträge). */
export const MANAGEMENT_DEEP_DIVE_HUB_ROUTES: readonly string[] = [Routes.finance.steering] as const;

/** Expected Cash Flows: aufgegangen in Steuerung-One-Pager — kein eigener Positioning-Entry. */
export const MANAGEMENT_READ_ONLY_POSITIONING_ROUTES: readonly string[] = [] as const;

export type ManagementModuleSurfaceDescriptor = {
  readonly route: string;
  readonly role: FinanceModuleManagementRole | undefined;
  readonly surfaceLevel: ManagementModuleSurfaceLevel | undefined;
  readonly topLevelTauglich: boolean;
  readonly reasonCode: string;
};

export function managementModuleSurfaceLevelForRoute(route: string): ManagementModuleSurfaceLevel | undefined {
  const role = FINANCE_MODULE_MANAGEMENT_ROLE_BY_ROUTE[route];
  if (!role) return undefined;
  switch (role) {
    case "management_entry_candidate":
      return "top_level_primary";
    case "comparison_specialist":
      return "secondary_comparison";
    case "operational_drilldown":
    case "foundation_support":
      return "linked_drilldown_only";
    default: {
      const _x: never = role;
      return _x;
    }
  }
}

export function managementModuleSurfaceDescriptor(route: string): ManagementModuleSurfaceDescriptor {
  const role = FINANCE_MODULE_MANAGEMENT_ROLE_BY_ROUTE[route];
  const surfaceLevel = managementModuleSurfaceLevelForRoute(route);
  if (!role || !surfaceLevel) {
    return {
      route,
      role,
      surfaceLevel,
      topLevelTauglich: false,
      reasonCode: "route_not_in_management_role_map_operational_or_unknown",
    };
  }
  const rule = MANAGEMENT_ROLE_SURFACE_RULES[role];
  return {
    route,
    role,
    surfaceLevel,
    topLevelTauglich: rule.topLevelTauglich,
    reasonCode: rule.reasonCode,
  };
}

/** Filter-Keys, die **nur** modulbezogen koordinierbar sind (keine Management-weite Pseudo-Globalität). */
export const MANAGEMENT_LAYER_MODULE_ONLY_FILTER_KEYS: readonly FinancePanelFilterKey[] = [
  "customer",
  "vendor",
  "legal_entity",
  "ap_status",
];

/** Keys mit `global_coordination` laut Trend-Foundation (Zeitraum/Stichtag). */
export const MANAGEMENT_LAYER_GLOBAL_COORDINATION_FILTER_KEYS: readonly FinancePanelFilterKey[] = [
  "as_of",
  "movement_window",
];

export function managementLayerFilterSurfaceRole(key: FinancePanelFilterKey): FilterSurfaceRole {
  return filterSurfaceRole(key);
}

/**
 * Pseudo-globale Filterwirkung für modulgebundene Keys verbieten (JSON fmlfi_03).
 */
export type ManagementFilterContextClaim = {
  readonly key: FinancePanelFilterKey;
  readonly claimAppliesFinanceManagementWide: boolean;
};

export type ManagementFilterContextEvaluation = {
  readonly allowed: boolean;
  readonly reasonCode: string;
};

export function evaluateManagementFilterContextClaim(
  claim: ManagementFilterContextClaim
): ManagementFilterContextEvaluation {
  const surface = filterSurfaceRole(claim.key);
  if (claim.claimAppliesFinanceManagementWide && surface === "module_only") {
    return {
      allowed: false,
      reasonCode: "pseudo_global_management_filter_forbidden_module_only_key",
    };
  }
  return {
    allowed: true,
    reasonCode: "filter_context_aligned_with_trend_foundation_surface_role",
  };
}

/** Dokumentierte Navigations-/Filter-Grundsätze (Guard-Layer, keine neuen Routen). */
export const MANAGEMENT_LAYER_IA_RULES = [
  "management_filter_surface_matches_trend_foundation_no_pseudo_global_customer_vendor",
  "gap_closure_bundle_does_not_add_management_hub_route",
  "management_entry_route_priority_matches_finance_vertical_core_order",
] as const;

/**
 * IA: Übersicht + Steering als Primäreinstiege; Central/Trend als Deep Dives nach Phase-2-Vergleichen; operative Drilldowns getrennt.
 */
export const MANAGEMENT_NAVIGATION_IA_PRINCIPLES = [
  "finance_root_and_steering_primary_central_and_trend_deep_dives_after_phase2_in_nav",
  "receivables_vs_liabilities_and_cash_in_vs_out_remain_specialist_pages_with_boundary_copy",
  "operational_drilldown_routes_remain_linked_strip_not_single_management_truth_dashboard",
  "finance_root_overview_stays_modular_kpi_strip_not_cross_domain_net",
] as const;

export type ManagementCondensationIntent =
  | { kind: "navigation_and_boundary_copy_only" }
  | { kind: "side_by_side_panels_same_screen"; allowsCrossDomainNumericNet: false }
  | { kind: "aggregated_cross_domain_net_balance" }
  | { kind: "phase2_comparison_reframed_as_single_management_truth" }
  | { kind: "prohibited_concept_headline"; conceptId: ManagementLayerProhibitedConceptId };

export type ManagementCondensationEvaluation = {
  readonly allowed: boolean;
  readonly reasonCode: string;
};

/**
 * Erlaubt nur Verdichtung über Navigation/Beschriftung oder nebeneinander ohne Netto über Domänen.
 * Spezialvergleiche nicht als eine Management-Gesamtwahrheit verdichten.
 */
export function evaluateManagementCondensationIntent(
  intent: ManagementCondensationIntent
): ManagementCondensationEvaluation {
  if (intent.kind === "aggregated_cross_domain_net_balance") {
    return {
      allowed: false,
      reasonCode: "cross_domain_net_forbidden_management_truth_finance_docs",
    };
  }
  if (intent.kind === "phase2_comparison_reframed_as_single_management_truth") {
    return {
      allowed: false,
      reasonCode: "phase2_comparison_requires_own_screen_boundaries_not_collapsed_headline",
    };
  }
  if (intent.kind === "prohibited_concept_headline") {
    return {
      allowed: false,
      reasonCode: `prohibited_management_concept_${intent.conceptId}`,
    };
  }
  if (intent.kind === "navigation_and_boundary_copy_only") {
    return { allowed: true, reasonCode: "linking_and_labels_only_no_new_sums" };
  }
  return {
    allowed: true,
    reasonCode: "side_by_side_allowed_if_no_single_net_kpi_across_domains",
  };
}
