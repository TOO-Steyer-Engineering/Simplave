import { Routes } from "@/lib/routes";
import type { OpenItemsPageQuery } from "@/lib/finance/open-items-query";
import { serializeOpenItemsPageQuery } from "@/lib/finance/open-items-query";

export function buildOpenItemsExportHref(query: OpenItemsPageQuery): string {
  const params = serializeOpenItemsPageQuery(query);
  const qs = params.toString();
  return `${Routes.finance.openItems}/export.csv${qs ? `?${qs}` : ""}`;
}
