import { createClient } from "@/lib/database/server";
import { FINANCE_AUDIT_FETCH_LIMIT } from "@/lib/finance/finance-audit-ui-patterns";
import type { FinanceAuditRow } from "@/lib/finance/finance-audit-types";

type DbAuditRow = {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  source: string;
  performed_at: string;
};

export async function loadFinanceAuditRows(): Promise<FinanceAuditRow[]> {
  const supabase = await createClient();

  const { data } = await supabase
    .schema("core")
    .from("audit_logs")
    .select(
      "id, entity_type, entity_id, action, old_value, new_value, source, performed_at",
    )
    .order("performed_at", { ascending: false })
    .limit(FINANCE_AUDIT_FETCH_LIMIT);

  return ((data ?? []) as DbAuditRow[]).map((row) => ({
    id: row.id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    action: row.action,
    oldValue: row.old_value,
    newValue: row.new_value,
    source: row.source,
    performedAt: row.performed_at,
  }));
}
