import { createClient } from "@/lib/database/server";
import { requireFinanceRead, hasAnyPermission } from "@/lib/permissions/requirePermission";
import { FinanceDatevSettingsClient, type FinanceDatevTarget } from "./FinanceDatevSettingsClient";
import type { DatevAccountMapRow, DatevBuMapRow } from "@/lib/finance/datev/mapping-from-rows";

export default async function FinanceDatevSettingsPage() {
  const supabase = await createClient();
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const canConfigure = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);

  const { data: targets } = await supabase
    .from("finance_datev_targets")
    .select("id, name, skr, advisor_no, client_no, fiscal_year_start, account_length")
    .eq("is_active", true)
    .order("name");

  const ids = (targets ?? []).map((t) => t.id);
  const accountRows: Record<string, DatevAccountMapRow[]> = {};
  const buRows: Record<string, DatevBuMapRow[]> = {};
  if (ids.length > 0) {
    const [{ data: accounts }, { data: bus }] = await Promise.all([
      supabase.from("finance_datev_account_map").select("target_id, kind, tax_rate_bps, account").in("target_id", ids),
      supabase.from("finance_datev_bu_map").select("target_id, direction, tax_rate_bps, bu_key").in("target_id", ids),
    ]);
    for (const row of accounts ?? []) {
      const list = accountRows[row.target_id] ?? [];
      list.push({ kind: row.kind, tax_rate_bps: row.tax_rate_bps, account: row.account });
      accountRows[row.target_id] = list;
    }
    for (const row of bus ?? []) {
      const list = buRows[row.target_id] ?? [];
      list.push({ direction: row.direction, tax_rate_bps: row.tax_rate_bps, bu_key: row.bu_key });
      buRows[row.target_id] = list;
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <FinanceDatevSettingsClient
        initialTargets={(targets ?? []) as FinanceDatevTarget[]}
        initialAccountRows={accountRows}
        initialBuRows={buRows}
        canConfigure={canConfigure}
      />
    </div>
  );
}
