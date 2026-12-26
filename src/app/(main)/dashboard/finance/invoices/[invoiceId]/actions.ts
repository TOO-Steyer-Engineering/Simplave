"use server";
import { createClient } from "@/lib/database/server";
import {
  assertProjectApprovalAllowsExternalBinding,
  fetchFinanceInvoiceProjectApproval,
} from "@/lib/finance/finance-invoice-project-approval";
import { tryGenerateEInvoiceAfterIssue } from "@/lib/finance/e-invoice/run-for-invoice";
/* AUTO:INVOICE_NUMBERING_START */
export async function assignInvoiceNumber(invoiceId: string): Promise<{ invoice_number: string }> {
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) throw new Error("not_authenticated");
 const { data: inv, error: invErr } = await supabase
 .from("finance_invoices")
 .select("id, tenant_id, invoice_number, invoice_year, invoice_seq")
 .eq("id", invoiceId)
 .single();
 if (invErr) throw new Error(invErr.message);
 if (!inv) throw new Error("INVOICE_NOT_FOUND");
 if (inv.invoice_number) return { invoice_number: inv.invoice_number };
 const year = new Date().getFullYear();
 const { data: nextData, error: nextErr } = await supabase
 .rpc("finance_next_invoice_number", { p_tenant_id: inv.tenant_id, p_year: year })
 .single();
 if (nextErr) throw new Error(nextErr.message);
 const next = nextData as { invoice_number: string; invoice_year: number; invoice_seq: number } | null;
 if (!next) throw new Error("RPC returned no data");
 const { error: updErr } = await supabase
 .from("finance_invoices")
 .update({
 invoice_number: next.invoice_number,
 invoice_year: next.invoice_year,
 invoice_seq: next.invoice_seq,
 })
 .eq("id", invoiceId)
 .is("invoice_number", null);
 if (updErr) throw new Error(updErr.message);
 const { data: inv2, error: inv2Err } = await supabase
 .from("finance_invoices")
 .select("invoice_number")
 .eq("id", invoiceId)
 .single();
 if (inv2Err) throw new Error(inv2Err.message);
 if (!inv2.invoice_number) throw new Error("invoice_number_assign_failed");
 return { invoice_number: inv2.invoice_number };
}
/* AUTO:INVOICE_NUMBERING_END */
/* AUTO:INVOICE_ISSUE_ITEMS_START */
export type InvoiceItemInput = {
 id?: string;
 position: number;
 title: string;
 description?: string | null;
 quantity: number;
 unit_price: number;
 tax_rate: number;
};
export async function issueInvoice(invoiceId: string): Promise<{
 invoice_id: string;
 invoice_number: string | null;
 status: string;
 issued_at: string | null;
}> {
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) throw new Error("not_authenticated");
 const { data: invRow } = await supabase
  .from("finance_invoices")
  .select("project_id")
  .eq("id", invoiceId)
  .single();
 const appr = await fetchFinanceInvoiceProjectApproval(supabase, invoiceId);
 assertProjectApprovalAllowsExternalBinding(invRow?.project_id as string | null | undefined, appr);
 const { data, error } = await supabase
 .rpc("finance_issue_invoice", { p_invoice_id: invoiceId })
 .single();
 if (error) throw new Error(error.message);
 const row = data as {
 invoice_id: string;
 invoice_number: string | null;
 status: string;
 issued_at: string | null;
 };
 await tryGenerateEInvoiceAfterIssue(supabase, invoiceId);
 return {
 invoice_id: row.invoice_id,
 invoice_number: row.invoice_number ?? null,
 status: row.status,
 issued_at: row.issued_at ?? null,
 };
}
export async function listInvoiceItems(invoiceId: string) {
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) throw new Error("not_authenticated");
 const { data, error } = await supabase
 .from("finance_invoice_items")
 .select("id, position, title, description, quantity, unit_price, tax_rate")
 .eq("invoice_id", invoiceId)
 .order("position", { ascending: true });
 if (error) throw new Error(error.message);
 return data ?? [];
}
export async function upsertInvoiceItem(
 invoiceId: string,
 tenantId: string,
 input: InvoiceItemInput
) {
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) throw new Error("not_authenticated");
 const row: Record<string, unknown> = {
 tenant_id: tenantId,
 invoice_id: invoiceId,
 position: input.position,
 title: input.title,
 description: input.description ?? null,
 quantity: input.quantity,
 unit_price: input.unit_price,
 tax_rate: input.tax_rate,
 };
 if (input.id) row.id = input.id;
 const { error } = await supabase
 .from("finance_invoice_items")
 .upsert(row, { onConflict: "id" });
 if (error) throw new Error(error.message);
}
export async function deleteInvoiceItem(itemId: string) {
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) throw new Error("not_authenticated");
 const { error } = await supabase
 .from("finance_invoice_items")
 .delete()
 .eq("id", itemId);
 if (error) throw new Error(error.message);
}
export async function listInvoiceEmailLogs(invoiceId: string) {
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) throw new Error("not_authenticated");
 const { data, error } = await supabase
 .from("finance_invoice_email_logs")
 .select("id, created_at, mode, to_email, cc_email, bcc_email, subject")
 .eq("invoice_id", invoiceId)
 .order("created_at", { ascending: false })
 .limit(25);
 if (error) throw new Error(error.message);
 return data ?? [];
}
/* AUTO:INVOICE_ISSUE_ITEMS_END */
