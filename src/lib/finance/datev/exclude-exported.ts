export type ExportedKey = `${string}:${string}`;

export function documentExportKey(kind: string, id: string): ExportedKey {
  return `${kind}:${id}`;
}

export function excludeAlreadyExported<
  T extends {
    invoices?: { id: string }[];
    creditNotes?: { id: string }[];
    payables?: { id: string }[];
    customerPayments?: { id: string }[];
    vendorPayments?: { id: string }[];
  },
>(docs: T, exported: Set<string>, includeExported: boolean): T {
  if (includeExported) return docs;
  const keep = (kind: string, id: string) => !exported.has(documentExportKey(kind, id));
  return {
    ...docs,
    invoices: docs.invoices?.filter((d) => keep("sales_invoice", d.id)),
    creditNotes: docs.creditNotes?.filter((d) => keep("credit_note", d.id)),
    payables: docs.payables?.filter((d) => keep("accounts_payable", d.id)),
    customerPayments: docs.customerPayments?.filter((d) => keep("customer_payment", d.id)),
    vendorPayments: docs.vendorPayments?.filter((d) => keep("vendor_payment", d.id)),
  };
}
