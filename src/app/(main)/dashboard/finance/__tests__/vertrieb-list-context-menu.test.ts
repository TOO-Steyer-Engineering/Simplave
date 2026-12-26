import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const clients = [
  "finance-core-offers/FinanceOffersClient.tsx",
  "finance-core-orders/FinanceOrdersClient.tsx",
  "finance-core-invoices/FinanceInvoicesCoreClient.tsx",
  "finance-core-credit-notes/FinanceCreditNotesClient.tsx",
  "finance-core-dunning/FinanceDunningClient.tsx",
  "open-items/FinanceOpenItemsClient.tsx",
] as const;

describe("Vertrieb-Listen Rechtsklick", () => {
  it.each(clients)("verdrahtet Kontextmenü in %s", (relative) => {
    const src = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/finance", relative),
      "utf8",
    );
    expect(src).toMatch(/FinanceDocumentListContextRow|AppTableContextRow/);
  });
});
