import { buildAttachmentStorageTarget } from "@/lib/documents/attachment-storage-actions";
import { EInvoiceMappingError, mapFinanceInvoiceToEInvoice } from "./map-finance-invoice";
import type { EInvoiceUblDocument, FinanceEInvoiceSource } from "./map-finance-invoice";

export const DEFAULT_E_INVOICE_FORMAT = "XRECHNUNG-UBL";
export const DEFAULT_E_INVOICE_LANG = "de-de";

export function eInvoiceXmlFileName(invoiceNumber: string): string {
  const sanitized = invoiceNumber.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${sanitized}-xrechnung.xml`;
}

export type PersistEInvoiceOk = {
  ok: true;
  format: string;
  storagePath: string;
};

export type PersistEInvoiceFail = {
  ok: false;
  error: string;
};

export type PersistEInvoiceResult = PersistEInvoiceOk | PersistEInvoiceFail;

export type EInvoiceGenerateFn = (
  ubl: EInvoiceUblDocument,
  options: { format: string; lang: string },
) => Promise<Buffer | Uint8Array | string>;

export type EInvoiceUploadFn = (input: {
  bucket: string;
  objectPath: string;
  body: Buffer;
  contentType: string;
}) => Promise<void>;

export type EInvoiceSaveResultFn = (result: PersistEInvoiceResult) => Promise<void>;

function toBuffer(rendered: Buffer | Uint8Array | string): Buffer {
  if (typeof rendered === "string") return Buffer.from(rendered, "utf8");
  return Buffer.from(rendered);
}

export async function persistGeneratedEInvoice(params: {
  tenantId: string;
  invoiceId: string;
  source: FinanceEInvoiceSource;
  generate: EInvoiceGenerateFn;
  upload: EInvoiceUploadFn;
  saveResult: EInvoiceSaveResultFn;
  format?: string;
  lang?: string;
}): Promise<PersistEInvoiceResult> {
  const format = params.format ?? DEFAULT_E_INVOICE_FORMAT;
  const lang = params.lang ?? DEFAULT_E_INVOICE_LANG;
  try {
    const ubl = mapFinanceInvoiceToEInvoice(params.source);
    const xml = toBuffer(await params.generate(ubl, { format, lang }));
    const invoiceNumber = params.source.invoice_number?.trim() || params.invoiceId;
    const fileName = eInvoiceXmlFileName(invoiceNumber);
    const target = buildAttachmentStorageTarget(params.tenantId, "e-invoice", params.invoiceId, fileName);
    await params.upload({
      bucket: target.bucket,
      objectPath: target.objectPath,
      body: xml,
      contentType: "application/xml",
    });
    const result: PersistEInvoiceOk = {
      ok: true,
      format,
      storagePath: `${target.bucket}/${target.objectPath}`,
    };
    await params.saveResult(result);
    return result;
  } catch (error) {
    const message =
      error instanceof EInvoiceMappingError
        ? error.message
        : error instanceof Error
          ? error.message
          : "e_invoice_generate_failed";
    const result: PersistEInvoiceFail = { ok: false, error: message };
    await params.saveResult(result);
    return result;
  }
}
