import { Routes } from "@/lib/routes";

/** Sidebar nav order for inventory module. */
export const INVENTORY_NAV_ORDER = [
  Routes.inventory.articles,
  Routes.inventory.assets,
  Routes.inventory.stock,
  Routes.inventory.movements,
  Routes.inventory.transfers,
  Routes.inventory.reservations,
  Routes.inventory.counts,
] as const;

export function inventoryNavLabelKey(href: string): string {
  switch (href) {
    case Routes.inventory.articles:
      return "nav.inventoryArticles";
    case Routes.inventory.assets:
      return "nav.assets";
    case Routes.inventory.stock:
      return "nav.inventoryStock";
    case Routes.inventory.movements:
      return "nav.inventoryMovements";
    case Routes.inventory.transfers:
      return "nav.inventoryTransfers";
    case Routes.inventory.reservations:
      return "nav.inventoryReservations";
    case Routes.inventory.counts:
      return "nav.inventoryCounts";
    default:
      return "nav.inventory";
  }
}
