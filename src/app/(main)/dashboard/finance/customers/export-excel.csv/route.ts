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
 .from("finance_customers")
 .select("id,customer_number,name,email,phone,is_active,created_at,updated_at")
 .order("name");
 if (error) return new Response(error.message, { status: 500 });
 const rows = (data ?? []) as Array<{
 id: string;
 customer_number: string | null;
 name: string;
 email: string | null;
 phone: string | null;
 is_active: boolean;
 created_at: string;
 updated_at: string;
 }>;
 const out: string[][] = [["id", "code", "name", "email", "phone", "vat_id", "is_active", "created_at", "updated_at"]];
 for (const r of rows) {
 out.push([
 str(r.id),
 str(r.customer_number),
 str(r.name),
 str(r.email),
 str(r.phone),
 "",
 str(r.is_active),
 str(r.created_at),
 str(r.updated_at),
 ]);
 }
 const csv = toCsv(out, ";");
 return new Response("\ufeff" + csv + "\n", {
 status: 200,
 headers: {
 "content-type": "text/csv; charset=utf-8",
 "content-disposition": "attachment; filename=\"customers_export_excel.csv\"",
 },
 });
}
