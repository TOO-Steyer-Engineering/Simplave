import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AtlasAnalyticsKind } from "@/lib/ai/atlas-analytics";
import { listOpenItems } from "@/lib/finance/open-items-service";

const SNAPSHOT_LIMIT = 50;

export async function countAtlasAnalytics(
  supabase: SupabaseClient,
  tenantId: string,
  kind: AtlasAnalyticsKind,
): Promise<number | null> {
  if (kind === "open_invoices_count") {
    const rows = await listOpenItems(supabase, tenantId, { limit: SNAPSHOT_LIMIT });
    return rows.length;
  }
  if (kind === "overdue_count") {
    const rows = await listOpenItems(supabase, tenantId, { limit: SNAPSHOT_LIMIT, overdueOnly: true });
    return rows.length;
  }
  const { data, error } = await supabase
    .from("tenant_tasks")
    .select("id")
    .eq("tenant_id", tenantId)
    .in("status", ["open", "in_progress", "todo", "doing"])
    .limit(SNAPSHOT_LIMIT);
  if (error) return null;
  return data?.length ?? 0;
}
