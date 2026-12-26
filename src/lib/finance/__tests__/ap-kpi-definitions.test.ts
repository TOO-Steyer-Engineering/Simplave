import { describe, expect, it } from "vitest";
import {
  AP_KPI_CATALOG,
  AP_KPI_IDS,
  AP_STOCK_KPI_IDS,
  type ApKpiId,
  type ApSourceDomain,
  getApKpiDefinition,
  isApStockKpiId,
  isSourceDomainAllowedForKpi,
} from "../ap-kpi-definitions";
import { assertApStockKpiDoesNotAllowProcessSources } from "../ap-kpi-service";

const PROCESS_SOURCES: ApSourceDomain[] = ["vendor_payment_runs", "vendor_payment_run_items", "expense_receipts"];

describe("ap-kpi-definitions", () => {
  it("exposes a fixed catalog for every KPI id", () => {
    for (const id of AP_KPI_IDS) {
      expect(AP_KPI_CATALOG[id].id).toBe(id);
      expect(getApKpiDefinition(id).canonicalSources.length).toBeGreaterThan(0);
    }
  });

  it("stock KPIs never allow vendor payment runs or expense receipts as sources", () => {
    for (const id of AP_STOCK_KPI_IDS) {
      for (const s of PROCESS_SOURCES) {
        expect(isSourceDomainAllowedForKpi(id, s)).toBe(false);
      }
      expect(() => assertApStockKpiDoesNotAllowProcessSources(id)).not.toThrow();
    }
  });

  it("ap_aging does not allow vendor_payment_runs as canonical evaluation source", () => {
    expect(isSourceDomainAllowedForKpi("ap_aging", "vendor_payment_runs")).toBe(false);
    expect(isSourceDomainAllowedForKpi("ap_aging", "finance_accounts_payable")).toBe(true);
  });

  it("planned_outflow allows payment run domains but not AP table", () => {
    expect(isSourceDomainAllowedForKpi("planned_outflow", "vendor_payment_runs")).toBe(true);
    expect(isSourceDomainAllowedForKpi("planned_outflow", "finance_accounts_payable")).toBe(false);
  });

  it("executed_outflow allows run items; not finance_accounts_payable", () => {
    expect(isSourceDomainAllowedForKpi("executed_outflow", "vendor_payment_run_items")).toBe(true);
    expect(isSourceDomainAllowedForKpi("executed_outflow", "finance_accounts_payable")).toBe(false);
  });

  it("expenses_recorded allows only expense_receipts", () => {
    expect(isSourceDomainAllowedForKpi("expenses_recorded", "expense_receipts")).toBe(true);
    expect(isSourceDomainAllowedForKpi("expenses_recorded", "finance_accounts_payable")).toBe(false);
  });

  it("distinguishes balance vs movement vs expense semantic kinds", () => {
    const stock: ApKpiId[] = ["open_liabilities", "ap_aging"];
    const planned: ApKpiId[] = ["planned_outflow"];
    const exec: ApKpiId[] = ["executed_outflow"];
    const exp: ApKpiId[] = ["expenses_recorded"];

    for (const id of stock) {
      expect(["ap_stock"]).toContain(AP_KPI_CATALOG[id].semanticKind);
    }
    expect(AP_KPI_CATALOG[planned[0]].semanticKind).toBe("planned_payment");
    expect(AP_KPI_CATALOG[exec[0]].semanticKind).toBe("executed_payment");
    expect(AP_KPI_CATALOG[exp[0]].semanticKind).toBe("expense_evidence");
  });

  it("isApStockKpiId matches the stock list only", () => {
    expect(isApStockKpiId("open_liabilities")).toBe(true);
    expect(isApStockKpiId("planned_outflow")).toBe(false);
  });
});
