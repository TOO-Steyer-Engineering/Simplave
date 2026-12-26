import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const clientSrc = readFileSync(join(dir, "..", "FinanceOverviewClient.tsx"), "utf8");
const panelSrc = readFileSync(join(dir, "..", "FinanceOverviewPanel.tsx"), "utf8");

describe("Finanzen-Überblick verlinkt auf Datensätze", () => {
  it("Top-Kunden führen zur Kundenakte, nicht nur zu offenen Posten", () => {
    expect(panelSrc).toContain("customerId");
    expect(clientSrc).toContain("partnersCustomersHubUrl");
    expect(clientSrc).not.toMatch(
      /topCustomers\.map[\s\S]*href=\{Routes\.finance\.openItems\}/,
    );
  });

  it("Aging-Zeilen führen in den gefilterten Bucket", () => {
    expect(clientSrc).toContain("aging=${row.bucket}");
  });
});
