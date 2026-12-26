import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import {
  mapReceiptScanRows,
  RECEIPT_SCAN_LIST_SELECT,
  type ReceiptScanListItem,
} from "@/lib/finance/receipt-scan/scan-list.server";

export type BelegscanScope = "mine" | "all";

export type BelegscanPageData = {
  scans: ReceiptScanListItem[];
  aiEnabled: boolean;
  canSeeAll: boolean;
  currentUserId: string;
  scope: BelegscanScope;
};

export async function loadBelegscanPageData(
  searchParams: { scope?: string },
  tenantId: string,
  userId: string,
  aiEnabled: boolean,
): Promise<BelegscanPageData> {
  const supabase = await createClient();
  const canSeeAll = await hasAnyPermission(supabase, ["finance.manage"]);

  const scope: BelegscanScope =
    searchParams.scope === "all" && canSeeAll ? "all" : "mine";

  let query = supabase
    .schema("finance")
    .from("receipt_scans")
    .select(RECEIPT_SCAN_LIST_SELECT)
    .neq("status", "discarded")
    .order("created_at", { ascending: false })
    .limit(200);

  if (scope === "mine") {
    query = query.eq("created_by", userId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const scans = await mapReceiptScanRows(supabase, data ?? [], { resolvePreviews: true });

  return {
    scans,
    aiEnabled,
    canSeeAll,
    currentUserId: userId,
    scope,
  };
}

export async function loadBelegscanLabels() {
  const { t } = await getServerTranslator();
  return { title: t("finance.receiptScan.title") };
}
