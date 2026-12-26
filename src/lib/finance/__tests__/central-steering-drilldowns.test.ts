import { describe, expect, it } from "vitest";
import {
  buildAccountsPayableListDrilldownHref,
  buildOpenItemsDrilldownHref,
} from "../central-steering-drilldowns";
import type { CentralSteeringQuery } from "../central-steering-query";

const baseQ: CentralSteeringQuery = {
  asOf: "2026-01-15",
  processFrom: "2026-01-01",
  processTo: "2026-01-31",
  customerId: "cust-1",
  vendorId: "ven-1",
  legalEntityId: "le-1",
  apStatus: "open",
  trendGranularity: "month",
};

describe("central-steering-drilldowns", () => {
  it("buildOpenItemsDrilldownHref sets asOf, customer, and extras", () => {
    const href = buildOpenItemsDrilldownHref(baseQ, { dueSlice: "overdue" });
    expect(href).toContain("asOf=2026-01-15");
    expect(href).toContain("customer=cust-1");
    expect(href).toContain("dueSlice=overdue");
  });

  it("buildAccountsPayableListDrilldownHref maps AP list params", () => {
    const href = buildAccountsPayableListDrilldownHref(baseQ);
    expect(href).toContain("asOf=2026-01-15");
    expect(href).toContain("vendorId=ven-1");
    expect(href).toContain("legalEntityId=le-1");
    expect(href).toContain("status=open");
  });
});
