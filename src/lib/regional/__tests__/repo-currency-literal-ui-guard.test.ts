import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * RC-05: Leichter Regressionsschutz — produktive fmt.currency-Aufrufe sollen keine harte
 * Standardwährung "EUR" als zweites Argument nutzen (Tenant-Default via regionalSettings).
 */
const ROOT = resolve(__dirname, "../../../..");
const FILES = [
  "src/app/(main)/dashboard/finance/steering/page.tsx",
  "src/app/(main)/dashboard/finance/finance-core-accounts-payable/page.tsx",
  "src/app/(main)/dashboard/finance/ap-liabilities-steering/page.tsx",
  // FinanceSteeringStockView gibt es nicht mehr; die Steuerungs-Ansichten sind jetzt diese beiden.
  "src/app/(main)/dashboard/finance/steering/FinanceSteeringDesktopCompanion.tsx",
  "src/components/finance/CentralSteeringExecutiveDashboard.tsx",
  "src/app/(main)/dashboard/finance/open-items/page.tsx",
  "src/app/(main)/dashboard/finance/finance-plus-receivables-analytics/page.tsx",
  "src/components/finance/FinanceSnapshotBundleSection.tsx",
] as const;

/** RCb: zentrale Finance-Export-/PDF-Routen — keine harte EUR-Anzeige via fmt.currency. */
const EXPORT_AND_PDF_FILES = [
  "src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts",
  "src/app/(main)/dashboard/finance/invoices/export.csv/route.ts",
  "src/app/(main)/dashboard/finance/open-items/export.csv/route.ts",
  "src/app/(main)/dashboard/finance/finance-core-accounts-payable/export.csv/route.ts",
  "src/app/(main)/dashboard/finance/payments/export.csv/route.ts",
  "src/app/(main)/dashboard/finance/finance-plus-receivables-analytics/export.csv/route.ts",
] as const;

const INVOICE_PDF_ROUTE =
  "src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts";
const INVOICE_PDF_MAPPER = "src/lib/finance/invoice-pdfcn-minimal.ts";

const FORBIDDEN = /fmt\.currency\([^)]*,\s*["']EUR["']\)/;

describe("repo currency literal UI guard (RC-05)", () => {
  it("listed finance surfaces do not pass EUR literal to fmt.currency", () => {
    for (const rel of FILES) {
      const abs = resolve(ROOT, rel);
      const src = readFileSync(abs, "utf8");
      expect(src, rel).not.toMatch(FORBIDDEN);
    }
  });
});

describe("repo currency literal export/PDF guard (RCb)", () => {
  it("listed finance export and PDF routes do not pass EUR literal to fmt.currency", () => {
    for (const rel of EXPORT_AND_PDF_FILES) {
      const abs = resolve(ROOT, rel);
      const src = readFileSync(abs, "utf8");
      expect(src, rel).not.toMatch(FORBIDDEN);
    }
  });

  it("invoice PDF uses regional formatting with invoice document currency", () => {
    const route = readFileSync(resolve(ROOT, INVOICE_PDF_ROUTE), "utf8");
    const mapper = readFileSync(resolve(ROOT, INVOICE_PDF_MAPPER), "utf8");
    expect(mapper).toMatch(/formatCurrencyRegional\s*\(\s*input\.regional/);
    expect(route).toMatch(/inv\.currency_code/);
    expect(route).toMatch(/mapFinanceInvoiceToPdfcnMinimal/);
    expect(route).toMatch(/renderInvoicePdfcnMinimal/);
    expect(route).not.toMatch(/from ["']pdf-lib["']/);
  });
});
