/**
 * D29: Document Template Integration
 * Couples the template variable registry with the existing Effective Context,
 * Company Defaults Resolver, and Document Chain Context.
 * Central source for document-aware template variable resolution.
 */

import type { TemplateResolutionResult } from "./resolve-template";

export type DocumentVariableSource =
  | "company.branding"
  | "company.defaults"
  | "template.meta"
  | "document.context"
  | "party.customer"
  | "party.vendor";

export type DocumentVariableDescriptor = {
  key: string;
  source: DocumentVariableSource;
  description: string;
  exampleValue: string;
};

export const DOCUMENT_VARIABLE_REGISTRY: DocumentVariableDescriptor[] = [
  { key: "company.branding.display_name", source: "company.branding", description: "Company display name from branding", exampleValue: "Acme GmbH" },
  { key: "company.branding.primary_color", source: "company.branding", description: "Primary brand color (hex)", exampleValue: "#111827" },
  { key: "company.branding.secondary_color", source: "company.branding", description: "Secondary brand color (hex)", exampleValue: "#6B7280" },
  { key: "company.branding.accent_color", source: "company.branding", description: "Accent brand color (hex)", exampleValue: "#2563EB" },
  { key: "company.branding.use_letterhead_pdf", source: "company.branding", description: "Whether letterhead PDF is used", exampleValue: "true" },
  { key: "company.name", source: "company.defaults", description: "Legal company name", exampleValue: "Acme GmbH" },
  { key: "company.address", source: "company.defaults", description: "Company address", exampleValue: "Musterstraße 1, 12345 Berlin" },
  { key: "company.taxId", source: "company.defaults", description: "Tax identification number", exampleValue: "DE123456789" },
  { key: "company.phone", source: "company.defaults", description: "Company phone number", exampleValue: "+49 30 12345678" },
  { key: "company.email", source: "company.defaults", description: "Company email", exampleValue: "info@acme.de" },
  { key: "template.name", source: "template.meta", description: "Template name", exampleValue: "Standardrechnung" },
  { key: "document.id", source: "document.context", description: "Document UUID", exampleValue: "abc-123" },
  // Must match persisted document fields after issue/send; numbering comes from core sequences / try_next_core_sequence_number (offers, orders, dunnings, delivery notes, credit notes, receipts, …) or finance_next_invoice_number for legacy invoices, not from template preview alone.
  { key: "document.number", source: "document.context", description: "Document number (invoice/offer/order/dunning/delivery/credit/receipt…)", exampleValue: "RE-2026-001" },
  { key: "document.subject", source: "document.context", description: "Optional document subject / title", exampleValue: "Hydraulikpresse Linie 3" },
  { key: "document.type", source: "document.context", description: "Document type (invoice/quote/credit_note)", exampleValue: "invoice" },
  { key: "document.status", source: "document.context", description: "Current lifecycle status", exampleValue: "sent" },
  { key: "customer.name", source: "party.customer", description: "Customer display name", exampleValue: "Acme GmbH" },
  { key: "customer.vatId", source: "party.customer", description: "Customer VAT ID (legacy)", exampleValue: "DE123456789" },
  { key: "customer.taxNumber", source: "party.customer", description: "Customer tax number (legacy)", exampleValue: "12/345/67890" },
  { key: "customer.tax.vat", source: "party.customer", description: "Customer VAT ID (semantic)", exampleValue: "DE123456789" },
  { key: "customer.tax.tax_number", source: "party.customer", description: "Customer tax number (semantic)", exampleValue: "12/345/67890" },
  { key: "customer.tax.business_id", source: "party.customer", description: "Customer business ID (semantic)", exampleValue: "12345678" },
  { key: "customer.custom.business_id", source: "party.customer", description: "Customer custom field (schema field_key or label slug)", exampleValue: "BIZ-12345" },
  { key: "vendor.name", source: "party.vendor", description: "Vendor display name", exampleValue: "Supplier AG" },
  { key: "vendor.vatId", source: "party.vendor", description: "Vendor VAT ID (legacy)", exampleValue: "DE987654321" },
  { key: "vendor.taxNumber", source: "party.vendor", description: "Vendor tax number (legacy)", exampleValue: "98/765/43210" },
  { key: "vendor.tax.vat", source: "party.vendor", description: "Vendor VAT ID (semantic)", exampleValue: "DE987654321" },
  { key: "vendor.tax.tax_number", source: "party.vendor", description: "Vendor tax number (semantic)", exampleValue: "98/765/43210" },
  { key: "vendor.tax.business_id", source: "party.vendor", description: "Vendor business ID (semantic)", exampleValue: "87654321" },
  { key: "vendor.custom.business_id", source: "party.vendor", description: "Vendor custom field (schema field_key or label slug)", exampleValue: "V-9988" },
];

export type DocumentTemplateContext = {
  template: TemplateResolutionResult | null;
  documentType: string;
  documentId: string;
  documentNumber: string | null;
  documentStatus: string;
  snapshotPresent: boolean;
  legalEntityId: string | null;
  legalEntityName: string | null;
};

export type PrintCheckResult = {
  isOutputReady: boolean;
  blockers: PrintCheckBlocker[];
  warnings: string[];
};

export type PrintCheckBlocker = {
  key: string;
  i18nKey: string;
};

export function runPrintCheck(ctx: DocumentTemplateContext): PrintCheckResult {
  const blockers: PrintCheckBlocker[] = [];
  const warnings: string[] = [];

  if (!ctx.template) {
    blockers.push({
      key: "no_template",
      i18nKey: "templates.printCheck.blockers.noTemplate",
    });
  }

  if (!ctx.snapshotPresent && ["sent", "finalized", "paid"].includes(ctx.documentStatus)) {
    blockers.push({
      key: "no_snapshot",
      i18nKey: "templates.printCheck.blockers.noSnapshot",
    });
  }

  if (!ctx.legalEntityId) {
    warnings.push("templates.printCheck.warnings.noLegalEntity");
  }

  if (!ctx.documentNumber) {
    warnings.push("templates.printCheck.warnings.noDocumentNumber");
  }

  return {
    isOutputReady: blockers.length === 0,
    blockers,
    warnings,
  };
}

export function getVariablesBySource(source: DocumentVariableSource): DocumentVariableDescriptor[] {
  return DOCUMENT_VARIABLE_REGISTRY.filter((v) => v.source === source);
}

export function getAllDocumentVariableKeys(): string[] {
  return DOCUMENT_VARIABLE_REGISTRY.map((v) => v.key);
}
