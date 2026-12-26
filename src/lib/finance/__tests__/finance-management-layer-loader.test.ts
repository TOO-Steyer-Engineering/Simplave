import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { loadManagementLayerPageData } from "../finance-management-layer-loader";
import { evaluateManagementCondensationIntent } from "../finance-management-layer-foundation";

describe("finance-management-layer-loader", () => {
  it("builds primary entries from foundation order", () => {
    const data = loadManagementLayerPageData({
      asOf: "2025-01-15",
      processFrom: "2025-01-01",
      processTo: "2025-01-31",
    });
    expect(data.primaryEntries.length).toBe(2);
    expect(data.primaryEntries[0].route).toBe(Routes.finance.root);
    expect(data.primaryEntries[1].route).toBe(Routes.finance.steering);
    expect(data.deepDiveEntries.map((e) => e.route)).toEqual([Routes.finance.steering]);
    expect(data.readOnlyPositioningEntries.map((e) => e.route)).toEqual([]);
    expect(data.specialistRoutes).toContain(`${Routes.finance.steering}#bestand`);
    expect(data.specialistRoutes).toContain(`${Routes.finance.steering}#bewegung`);
    expect(data.specialistRoutes).toContain(`${Routes.finance.steering}#cash`);
    expect(data.operationalRoutes).toContain(Routes.finance.apLiabilitiesSteering);
    expect(data.globalFilterKeys.length).toBeGreaterThan(0);
    expect(data.moduleOnlyFilterKeys.length).toBeGreaterThan(0);
  });

  it("foundation forbids cross-domain net condensation", () => {
    expect(evaluateManagementCondensationIntent({ kind: "aggregated_cross_domain_net_balance" }).allowed).toBe(
      false
    );
  });
});
