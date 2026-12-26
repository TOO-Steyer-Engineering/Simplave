/**
 * Management-Layer Phase 2 — rein beschreibende Navigation/IA, keine aggregierte Management-Wahrheit.
 */

import { Routes } from "@/lib/routes";
import type { CentralSteeringQuery } from "./central-steering-query";
import { serializeCentralSteeringQuery } from "./central-steering-query";
import {
  FINANCE_MODULE_MANAGEMENT_ROLE_BY_ROUTE,
  MANAGEMENT_DEEP_DIVE_HUB_ROUTES,
  MANAGEMENT_LAYER_GLOBAL_COORDINATION_FILTER_KEYS,
  MANAGEMENT_LAYER_MODULE_ONLY_FILTER_KEYS,
  MANAGEMENT_MANAGEMENT_ENTRY_HUB_ROUTES,
  MANAGEMENT_READ_ONLY_POSITIONING_ROUTES,
  managementModuleSurfaceDescriptor,
  MANAGEMENT_NAVIGATION_IA_PRINCIPLES,
  type FinanceModuleManagementRole,
} from "./finance-management-layer-foundation";

export type ManagementLayerNavItem = {
  readonly route: string;
  readonly role: FinanceModuleManagementRole | undefined;
  readonly topLevelTauglich: boolean;
  readonly reasonCode: string;
};

export type ManagementLayerPageData = {
  readonly query: CentralSteeringQuery;
  readonly queryString: string;
  readonly primaryEntries: readonly ManagementLayerNavItem[];
  readonly deepDiveEntries: readonly ManagementLayerNavItem[];
  readonly readOnlyPositioningEntries: readonly ManagementLayerNavItem[];
  readonly specialistRoutes: readonly string[];
  readonly operationalRoutes: readonly string[];
  readonly iaPrinciples: readonly string[];
  readonly globalFilterKeys: readonly string[];
  readonly moduleOnlyFilterKeys: readonly string[];
};

const SPECIALIST_ROUTES: readonly string[] = [
  `${Routes.finance.steering}#bestand`,
  `${Routes.finance.steering}#bewegung`,
  `${Routes.finance.steering}#cash`,
];

const OPERATIONAL_ROUTES: readonly string[] = [
  Routes.finance.openItems,
  Routes.finance.payments,
  Routes.finance.accountsPayable,
  Routes.finance.apLiabilitiesSteering,
  Routes.finance.vendorPaymentRuns,
];

function mapNavItems(routes: readonly string[]): ManagementLayerNavItem[] {
  return routes.map((route) => {
    const d = managementModuleSurfaceDescriptor(route);
    return {
      route,
      role: d.role,
      topLevelTauglich: d.topLevelTauglich,
      reasonCode: d.reasonCode,
    };
  });
}

export function loadManagementLayerPageData(query: CentralSteeringQuery): ManagementLayerPageData {
  const queryString = serializeCentralSteeringQuery(query).toString();
  const primaryEntries = mapNavItems(MANAGEMENT_MANAGEMENT_ENTRY_HUB_ROUTES);
  const deepDiveEntries = mapNavItems(MANAGEMENT_DEEP_DIVE_HUB_ROUTES);
  const readOnlyPositioningEntries = mapNavItems(MANAGEMENT_READ_ONLY_POSITIONING_ROUTES);

  return {
    query,
    queryString,
    primaryEntries,
    deepDiveEntries,
    readOnlyPositioningEntries,
    specialistRoutes: [...SPECIALIST_ROUTES],
    operationalRoutes: [...OPERATIONAL_ROUTES],
    iaPrinciples: [...MANAGEMENT_NAVIGATION_IA_PRINCIPLES],
    globalFilterKeys: [...MANAGEMENT_LAYER_GLOBAL_COORDINATION_FILTER_KEYS],
    moduleOnlyFilterKeys: [...MANAGEMENT_LAYER_MODULE_ONLY_FILTER_KEYS],
  };
}

export function managementRoleForRoute(route: string): FinanceModuleManagementRole | undefined {
  return FINANCE_MODULE_MANAGEMENT_ROLE_BY_ROUTE[route];
}
