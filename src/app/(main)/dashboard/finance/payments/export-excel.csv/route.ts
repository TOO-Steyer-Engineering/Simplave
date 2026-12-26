import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { toCsv } from "@/lib/hr/employeeRegistry";
import {
  type FinancePaymentsLedgerDbRow,
  financePaymentsLedgerRowsFromDb,
  formatFinancePaymentsLedgerPreamble,
} from "@/lib/finance/finance-payments-ledger-export";

/**
 * Excel-orientierte CSV-Variante: Semikolon + BOM; gleicher Contract und Spalten wie `export.csv`.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const forbidden = await requireAnyPermissionOr403(supabase, ["finance.read", "finance.write", "finance.manage"]);
  if (forbidden) return forbidden;

  const { data, error } = await supabase
    .from("finance_payments")
    .select("id,invoice_id,amount,currency_code,status,paid_at,created_at,updated_at")
    .order("created_at", { ascending: false });

  if (error) return new Response(error.message, { status: 500 });

  const rows = (data ?? []) as FinancePaymentsLedgerDbRow[];

  const preamble = formatFinancePaymentsLedgerPreamble(true);
  const out = financePaymentsLedgerRowsFromDb(rows);
  const csv = toCsv(out, ";");
  return new Response("\ufeff" + preamble + csv + "\n", {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="payments_export_excel.csv"',
    },
  });
}
