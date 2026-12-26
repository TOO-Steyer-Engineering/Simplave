import type { HrAssetRow } from "@/lib/hr/assets-types";
import { assetCategoryLabel } from "@/lib/hr/assets-types";
import type { HrAssetStatus } from "@/lib/hr/assets-ui-patterns";

export type AssetsBrowseQuery = {
  status: string;
  categoryId: string;
  sort: string;
  order: "asc" | "desc";
};

export const ASSETS_BROWSE_DEFAULT_QUERY: AssetsBrowseQuery = {
  status: "",
  categoryId: "",
  sort: "asset_number",
  order: "asc",
};

export function parseAssetsBrowseQuery(
  params: Record<string, string | string[] | undefined>,
): AssetsBrowseQuery {
  const pick = (key: string) => {
    const v = params[key];
    return typeof v === "string" ? v : "";
  };
  const order = pick("order") === "desc" ? "desc" : "asc";
  return {
    status: pick("status"),
    categoryId: pick("category_id"),
    sort: pick("sort") || ASSETS_BROWSE_DEFAULT_QUERY.sort,
    order,
  };
}

export function assetsBrowseFiltersActive(q: AssetsBrowseQuery): boolean {
  return Boolean(q.status || q.categoryId);
}

export function filterAssetsRows(
  rows: HrAssetRow[],
  query: string,
  browseQuery: AssetsBrowseQuery,
): HrAssetRow[] {
  const q = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (browseQuery.status && row.status !== browseQuery.status) return false;
    if (browseQuery.categoryId && row.asset_category_id !== browseQuery.categoryId) return false;
    if (!q) return true;
    const hay = [
      row.asset_number,
      row.name,
      row.serial_number,
      row.manufacturer,
      row.model,
      assetCategoryLabel(row),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

export function sortAssetsRows(
  rows: HrAssetRow[],
  sort: string,
  order: "asc" | "desc",
): HrAssetRow[] {
  const dir = order === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const val = (row: HrAssetRow): string | number => {
      switch (sort) {
        case "name":
          return row.name.toLowerCase();
        case "status":
          return row.status;
        case "category":
          return assetCategoryLabel(row).toLowerCase();
        case "purchase_date":
          return row.purchase_date ?? "";
        case "asset_number":
        default:
          return row.asset_number.toLowerCase();
      }
    };
    const av = val(a);
    const bv = val(b);
    if (av < bv) return -1 * dir;
    if (av > bv) return 1 * dir;
    return 0;
  });
}

export function assetStatusLabelKey(status: string): string {
  const map: Record<HrAssetStatus, string> = {
    AVAILABLE: "dashboard.personnel.hrCore.assets.status.available",
    ASSIGNED: "dashboard.personnel.hrCore.assets.status.assigned",
    MAINTENANCE: "dashboard.personnel.hrCore.assets.status.maintenance",
    DISPOSED: "dashboard.personnel.hrCore.assets.status.disposed",
    LOST: "dashboard.personnel.hrCore.assets.status.disposed",
  };
  return map[status as HrAssetStatus] ?? status;
}
