import {
  finanzenLegacySearchToHubHref,
  lagerLegacySearchToHubHref,
  personalLegacySearchToHubHref,
  vertriebLegacySearchToHubHref,
} from "@/lib/nav/module-hub-tabs";
import { Routes } from "@/lib/routes";

type Params = Record<string, string | string[] | undefined>;

/**
 * Alte Listen-Adressen, deren Seiten nur noch auf einen Hub-Tab weiterleiten. Die Weiterleitung
 * passiert im Proxy, vor dem Rendern: als redirect() in der Seite lief sie im Browser während
 * des Aufbaus und brachte den Next-Router zum Absturz (React #310, „Application error“).
 */
const LEGACY_HUB_REDIRECTS: Record<string, (params: Params) => string> = {
  [Routes.finance.offers]: (p) => vertriebLegacySearchToHubHref("offers", p),
  [Routes.finance.orders]: (p) => vertriebLegacySearchToHubHref("orders", p),
  [Routes.finance.invoicesCore]: (p) => vertriebLegacySearchToHubHref("invoices", p),
  [Routes.finance.creditNotes]: (p) => vertriebLegacySearchToHubHref("creditNotes", p),
  [Routes.finance.dunning]: (p) => vertriebLegacySearchToHubHref("dunning", p),
  [Routes.finance.deliveryNotes]: (p) => vertriebLegacySearchToHubHref("deliveryNotes", p),
  [Routes.finance.openItems]: (p) => vertriebLegacySearchToHubHref("openItems", p),
  [Routes.finance.steering]: (p) => finanzenLegacySearchToHubHref("steering", p),
  [Routes.finance.planBudget]: (p) => finanzenLegacySearchToHubHref("planBudget", p),
  [Routes.finance.payments]: (p) => finanzenLegacySearchToHubHref("payments", p),
  [Routes.finance.accountsPayable]: (p) => vertriebLegacySearchToHubHref("invoices", { ...p, richtung: "eingang" }),
  [Routes.finance.purchaseOrders]: (p) => vertriebLegacySearchToHubHref("purchaseOrders", p),
  [Routes.finance.datevExport]: (p) => finanzenLegacySearchToHubHref("datevExport", p),
  [Routes.inventory.articles]: (p) => lagerLegacySearchToHubHref("articles", p),
  [Routes.inventory.stock]: (p) => lagerLegacySearchToHubHref("stock", p),
  [Routes.inventory.movements]: (p) => lagerLegacySearchToHubHref("movements", p),
  [Routes.inventory.transfers]: (p) => lagerLegacySearchToHubHref("transfers", p),
  [Routes.inventory.reservations]: (p) => lagerLegacySearchToHubHref("reservations", p),
  [Routes.inventory.counts]: (p) => lagerLegacySearchToHubHref("counts", p),
  [Routes.hr.employees]: (p) => personalLegacySearchToHubHref("employees", p),
};

/** Ziel-URL im Hub für eine alte Listen-Adresse, sonst null. */
export function legacyHubRedirectHref(pathname: string, search: URLSearchParams): string | null {
  const target = LEGACY_HUB_REDIRECTS[pathname.replace(/\/+$/, "")];
  if (!target) return null;
  const params: Params = {};
  search.forEach((value, key) => {
    params[key] = value;
  });
  return target(params);
}
