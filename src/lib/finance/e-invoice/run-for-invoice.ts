import type { SupabaseClient } from "@supabase/supabase-js";
import { persistGeneratedEInvoice, type PersistEInvoiceResult } from "./generate-and-store";
import { loadFinanceEInvoiceSource } from "./load-source";

export async function generateAndStoreEInvoiceForInvoiceId(
  supabase: SupabaseClient,
  invoiceId: string,
): Promise<PersistEInvoiceResult | null> {
  const loaded = await loadFinanceEInvoiceSource(supabase, invoiceId);
  if (!loaded) return null;

  const { generateEInvoiceXml } = await import("./generate-xml");

  return persistGeneratedEInvoice({
    tenantId: loaded.tenantId,
    invoiceId,
    source: loaded.source,
    generate: generateEInvoiceXml,
    upload: async ({ bucket, objectPath, body, contentType }) => {
      const { error } = await supabase.storage.from(bucket).upload(objectPath, body, {
        contentType,
        upsert: true,
      });
      if (error) throw new Error(error.message);
    },
    saveResult: async (result) => {
      const patch = result.ok
        ? {
            e_invoice_format: result.format,
            e_invoice_storage_path: result.storagePath,
            e_invoice_generated_at: new Date().toISOString(),
            e_invoice_error: null,
          }
        : {
            e_invoice_error: result.error,
            e_invoice_generated_at: new Date().toISOString(),
          };
      const { error } = await supabase.from("finance_invoices").update(patch).eq("id", invoiceId);
      if (error) throw new Error(error.message);
    },
  });
}

/** Fire-and-forget wrapper: never throws into issue/send. */
export async function tryGenerateEInvoiceAfterIssue(
  supabase: SupabaseClient,
  invoiceId: string,
): Promise<void> {
  try {
    await generateAndStoreEInvoiceForInvoiceId(supabase, invoiceId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "e_invoice_generate_failed";
    try {
      await supabase
        .from("finance_invoices")
        .update({
          e_invoice_error: message,
          e_invoice_generated_at: new Date().toISOString(),
        })
        .eq("id", invoiceId);
    } catch {
      console.error("[e-invoice] failed to persist generate error", error);
    }
  }
}
