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
 .from("finance_invoice_items")
 .select("id,invoice_id,description,quantity,unit_price,amount,sort_order,created_at,updated_at")
 .order("invoice_id")
 .order("sort_order");
 if (error) return new Response(error.message, { status: 500 });
 const rows = (data ?? []) as Array<{
 id: string;
 invoice_id: string;
 description: string;
 quantity: number;
 unit_price: number;
 amount: number;
 sort_order: number;
 created_at: string;
 updated_at: string;
 }>;
 const out: string[][] = [
 ["id", "invoice_id", "description", "quantity", "unit_price", "amount", "sort_order", "created_at", "updated_at"],
 ];
 for (const r of rows) {
 out.push([
 str(r.id),
 str(r.invoice_id),
 str(r.description),
 str(r.quantity),
 str(r.unit_price),
 str(r.amount),
 str(r.sort_order),
 str(r.created_at),
 str(r.updated_at),
 ]);
 }
 const csv = toCsv(out, ";");
 return new Response("\ufeff" + csv + "\n", {
 status: 200,
 headers: {
 "content-type": "text/csv; charset=utf-8",
 "content-disposition": "attachment; filename=\"invoice_items_export_excel.csv\"",
 },
 });
}
