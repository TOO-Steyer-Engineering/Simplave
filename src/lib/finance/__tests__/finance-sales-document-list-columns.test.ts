import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { FINANCE_DOCUMENT_LIST_COL_WIDTHS } from "@/lib/finance/finance-ui-patterns";

const CLIENTS = [
  "src/app/(main)/dashboard/finance/finance-core-offers/FinanceOffersClient.tsx",
  "src/app/(main)/dashboard/finance/finance-core-orders/FinanceOrdersClient.tsx",
  "src/app/(main)/dashboard/finance/finance-core-invoices/FinanceInvoicesCoreClient.tsx",
];

function columnIdsFromClient(rel: string): string[] {
  const src = readFileSync(resolve(process.cwd(), rel), "utf8");
  return [...src.matchAll(/id: "(\w+)" as \w+ColumnId/g)].map((match) => match[1]);
}

describe("finance sales document list columns", () => {
  it("defines a subject column width next to customer", () => {
    expect(FINANCE_DOCUMENT_LIST_COL_WIDTHS.subject).toBe(FINANCE_DOCUMENT_LIST_COL_WIDTHS.customer);
  });

  it.each(CLIENTS)("places subject directly after id in %s", (rel) => {
    const ids = columnIdsFromClient(rel);
    expect(ids[0]).toBe("id");
    expect(ids[1]).toBe("subject");
  });
});
