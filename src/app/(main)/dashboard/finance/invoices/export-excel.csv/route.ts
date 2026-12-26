import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { toCsv } from "@/lib/hr/employeeRegistry";
function str(v: unknown): string {
 if (v === null || v === undefined) return "";
 return String(v);
}
export async function GET() {
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) return new Response("Unauthorized", { status: 401 });
 const forbidden = await requireAnyPermissionOr403(supabase, ["finance.read", "finance.write", "finance.manage"]);
 if (forbidden) return forbidden;
 const { data, error } = await supabase
 .from("finance_invoices")
 .select("id,invoice_number,customer_id,status,currency_code,issue_date,due_date,subtotal,tax_amount,total,created_at,updated_at")
 .order("created_at", { ascending: false });
 if (error) return new Response(error.message, { status: 500 });
 const rows = (data ?? []) as Array<{
 id: string;
 invoice_number: string | null;
 customer_id: string;
 status: string;
 currency_code: string;
 issue_date: string | null;
 due_date: string | null;
 subtotal: number;
 tax_amount: number;
 total: number;
 created_at: string;
 updated_at: string;
 }>;
 const out: string[][] = [
 ["id", "invoice_no", "customer_id", "status", "currency", "issued_on", "due_on", "subtotal_cents", "tax_cents", "total_cents", "created_at", "updated_at"],
 ];
 for (const r of rows) {
 const subtotalCents = Math.round((r.subtotal ?? 0) * 100);
 const taxCents = Math.round((r.tax_amount ?? 0) * 100);
 const totalCents = Math.round((r.total ?? 0) * 100);
 out.push([
 str(r.id),
 str(r.invoice_number),
 str(r.customer_id),
 str(r.status),
 str(r.currency_code),
 str(r.issue_date),
 str(r.due_date),
 str(subtotalCents),
 str(taxCents),
 str(totalCents),
 str(r.created_at),
 str(r.updated_at),
 ]);
 }
 const csv = toCsv(out, ";");
 return new Response("\ufeff" + csv + "\n", {
 status: 200,
 headers: {
 "content-type": "text/csv; charset=utf-8",
 "content-disposition": "attachment; filename=\"invoices_export_excel.csv\"",
 },
 });
}
