import { NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
export const dynamic = "force-dynamic";
function encodeRFC3986(str: string) {
 return encodeURIComponent(str).replace(/[!'()*]/g, (c) =>
 "%" + c.charCodeAt(0).toString(16).toUpperCase()
 );
}
export async function GET(req: Request, ctx: { params: Promise<{ invoiceId: string }> }) {
 const { invoiceId } = await ctx.params;
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) return new NextResponse("Unauthorized", { status: 401 });
 const { data: inv, error: invErr } = await supabase
 .from("finance_invoices")
 .select("id, tenant_id, invoice_number, customer_id, total, currency_code")
 .eq("id", invoiceId)
 .single();
 if (invErr) return new NextResponse(invErr.message, { status: 500 });
 if (!inv) return new NextResponse("Not found", { status: 404 });
 let customerEmail = "";
 let customerName = "";
 if (inv.customer_id) {
 const { data: cust } = await supabase
 .from("finance_customers")
 .select("email, name")
 .eq("id", inv.customer_id)
 .maybeSingle();
 customerEmail = cust?.email ?? "";
 customerName = cust?.name ?? "";
 }
 const { data: ts, error: tsErr } = await supabase
 .from("tenant_settings")
 .select("invoice_email_logging_bcc")
 .eq("tenant_id", inv.tenant_id)
 .maybeSingle();
 if (tsErr) return new NextResponse(tsErr.message, { status: 500 });
 const bcc =
 ts?.invoice_email_logging_bcc ?? process.env.ERP_MAIL_LOG_BCC ?? "";
 if (!bcc)
 return new NextResponse(
 "Missing invoice_email_logging_bcc (tenant_settings) or ERP_MAIL_LOG_BCC",
 { status: 400 }
 );
 const to = customerEmail;
 const subject = inv.invoice_number ? `Invoice ${inv.invoice_number}` : "Invoice";
 const body = [
 `Hello ${customerName}`.trim(),
 "",
 `Please find your invoice ${inv.invoice_number ?? ""}`.trim(),
 `Total: ${inv.total ?? 0} ${inv.currency_code ?? ""}`.trim(),
 "",
 "Best regards",
 ].join("\n");
 await supabase.from("finance_invoice_email_logs").insert({
 tenant_id: inv.tenant_id,
 invoice_id: inv.id,
 created_by: auth.user.id,
 mode: "mailto",
 to_email: to || null,
 bcc_email: bcc,
 subject,
 body_preview: body.slice(0, 500),
 });
 const q = new URLSearchParams();
 if (subject) q.set("subject", subject);
 if (body) q.set("body", body);
 q.set("bcc", bcc);
 const mailto = `mailto:${encodeRFC3986(to)}?${q.toString()}`;
 return NextResponse.redirect(mailto, { status: 302 });
}
