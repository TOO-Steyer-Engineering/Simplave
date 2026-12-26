import { InvoiceService, type Invoice } from "@e-invoice-eu/core";
import type { EInvoiceGenerateFn } from "./generate-and-store";

export const generateEInvoiceXml: EInvoiceGenerateFn = async (ubl, options) => {
  try {
    const service = new InvoiceService(console);
    const rendered = await service.generate(ubl as Invoice, options);
    if (typeof rendered === "string") return Buffer.from(rendered, "utf8");
    return Buffer.from(rendered as Uint8Array);
  } catch (error) {
    const errors = (error as { errors?: unknown }).errors;
    if (Array.isArray(errors) && errors.length > 0) {
      throw new Error(`e-invoice validation failed: ${JSON.stringify(errors)}`);
    }
    throw error;
  }
};
