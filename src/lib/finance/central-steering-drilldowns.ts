/**
 * FSML2 — Deep-Link-Helfer für Central Steering / Executive-Dashboard.
 * Nur kanonische Query-Parameter der Zielseiten; keine zweite Filtersemantik.
 * Vendor-Runs / Spesen: bei fehlender kanonischer URL-Vorbelegung Basis-Route nutzen (siehe PHASE2_CLOSURE).
 */

import { Routes } from "@/lib/routes";
import type { CentralSteeringQuery } from "./central-steering-query";

/** Open Items: `customer`, `asOf` (Bewertung), optional `dueSlice` / `status` wie Zielseite. */
export function buildOpenItemsDrilldownHref(
  q: CentralSteeringQuery,
  extras?: Record<string, string>
): string {
  const p = new URLSearchParams();
  if (q.asOf) p.set("asOf", q.asOf);
  if (q.customerId) p.set("customer", q.customerId);
  if (extras) {
    for (const [k, v] of Object.entries(extras)) {
      p.set(k, v);
    }
  }
  const s = p.toString();
  return s ? `${Routes.finance.openItems}?${s}` : Routes.finance.openItems;
}

/** AP-Liste: `asOf`, `vendorId`, `legalEntityId`, `status` — wie `finance-core-accounts-payable`. */
export function buildAccountsPayableListDrilldownHref(q: CentralSteeringQuery): string {
  const p = new URLSearchParams();
  if (q.asOf) p.set("asOf", q.asOf);
  if (q.vendorId) p.set("vendorId", q.vendorId);
  if (q.legalEntityId) p.set("legalEntityId", q.legalEntityId);
  if (q.apStatus) p.set("status", q.apStatus);
  const s = p.toString();
  return s ? `${Routes.finance.accountsPayable}?${s}` : Routes.finance.accountsPayable;
}
