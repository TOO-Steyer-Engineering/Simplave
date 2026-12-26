import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { FINANCE_PROJECTS_REPORTS_EXPORTS_REMAINING_GAPS_CLOSURE_REGISTRY } from "@/lib/finance/finance-projects-reports-exports-remaining-gaps-closure-scope";
import { GET as vendorAliasExportJsonGet } from "@/app/(main)/dashboard/finance/vendor-payment-runs/[runId]/export.json/route";
import { GET as vendorAliasExportXmlGet } from "@/app/(main)/dashboard/finance/vendor-payment-runs/[runId]/export.xml/route";

const ROOT = resolve(__dirname, "../../../..");

function src(rel: string): string {
  return readFileSync(resolve(ROOT, rel), "utf8");
}

describe("Post-Closure 03b — Remaining gaps closure", () => {
  it("Registry listet die drei JSON-Gap-IDs RPT-03B-01 … RPT-03B-03", () => {
    const ids = new Set(FINANCE_PROJECTS_REPORTS_EXPORTS_REMAINING_GAPS_CLOSURE_REGISTRY.map((r) => r.gapId));
    expect(ids.has("RPT-03B-01")).toBe(true);
    expect(ids.has("RPT-03B-02")).toBe(true);
    expect(ids.has("RPT-03B-03")).toBe(true);
    expect(FINANCE_PROJECTS_REPORTS_EXPORTS_REMAINING_GAPS_CLOSURE_REGISTRY.length).toBe(3);
  });

  describe("RPT-03B-01: Vendor run path alias (308 → finance-core)", () => {
    it("export.json-Alias leitet auf kanonischen export.json-Pfad um", async () => {
      const runId = "test-run-id";
      const res = await vendorAliasExportJsonGet(
        new Request(`http://localhost/dashboard/finance/vendor-payment-runs/${runId}/export.json`),
        { params: Promise.resolve({ runId }) }
      );
      expect(res.status).toBe(308);
      const loc = res.headers.get("location");
      expect(loc).toBeTruthy();
      expect(loc).toContain("/dashboard/finance/finance-core-vendor-payment-runs/");
      expect(loc).toContain(runId);
      expect(loc).toContain("/export.json");
    });

    it("export.xml-Alias leitet auf kanonischen export.xml-Pfad um", async () => {
      const runId = "run-xyz";
      const res = await vendorAliasExportXmlGet(
        new Request(`https://app.example/dashboard/finance/vendor-payment-runs/${runId}/export.xml`),
        { params: Promise.resolve({ runId }) }
      );
      expect(res.status).toBe(308);
      const loc = res.headers.get("location");
      expect(loc).toContain(`${Routes.finance.vendorPaymentRun(runId)}/export.xml`);
    });

    it("Routes enthält dokumentierte Alias-Konstanten", () => {
      expect(Routes.finance.vendorPaymentRunsAlias).toBe("/dashboard/finance/vendor-payment-runs");
      expect(Routes.finance.vendorPaymentRunAlias("R1")).toBe("/dashboard/finance/vendor-payment-runs/R1");
    });
  });

  describe("RPT-03B-02: Invoice PDF permission parity", () => {
    it("export.pdf/route.ts nutzt requireAnyPermissionOr403 wie CSV-Exporte", () => {
      const body = src("src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts");
      expect(body).toMatch(/requireAnyPermissionOr403/);
      expect(body).toContain("finance.read");
      expect(body).toContain("finance.write");
      expect(body).toContain("finance.manage");
    });
  });
});
