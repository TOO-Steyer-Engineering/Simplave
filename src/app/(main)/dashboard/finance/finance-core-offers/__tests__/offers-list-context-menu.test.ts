import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const clientSrc = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/finance/finance-core-offers/FinanceOffersClient.tsx"),
  "utf8",
);

describe("FinanceOffersClient Rechtsklick", () => {
  it("legt Zeilenaktionen auf FinanceDocumentListContextRow", () => {
    expect(clientSrc).toContain("FinanceDocumentListContextRow");
    expect(clientSrc).toContain('kind="offer"');
  });
});
