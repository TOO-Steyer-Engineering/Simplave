/** @vitest-environment node */

import { describe, expect, it } from "vitest";
import {
  CUSTOMER_DETAIL_TABS,
  DEFAULT_CUSTOMER_DETAIL_TAB,
  partnersCustomersHubUrl,
  parsePartnersCustomersHubParams,
} from "../partners-customers-hub-url";

describe("partners-customers-hub-url", () => {
  it("exposes core/address/bank/contacts/notes detail tabs", () => {
    expect(CUSTOMER_DETAIL_TABS).toEqual(["core", "address", "bank", "contacts", "notes"]);
    expect(DEFAULT_CUSTOMER_DETAIL_TAB).toBe("core");
  });

  it("builds hub url with customer selection and detailTab", () => {
    expect(
      partnersCustomersHubUrl({
        customerId: "c1",
        detailTab: "address",
      }),
    ).toBe(
      "/dashboard/finance/partners?tab=customers&customerId=c1&detailTab=address",
    );
  });

  it("omits default detailTab=core and empty customerId", () => {
    expect(partnersCustomersHubUrl({})).toBe(
      "/dashboard/finance/partners?tab=customers",
    );
    expect(partnersCustomersHubUrl({ customerId: "c1" })).toBe(
      "/dashboard/finance/partners?tab=customers&customerId=c1",
    );
  });

  it("parses selection and detailTab; falls back to core", () => {
    expect(
      parsePartnersCustomersHubParams(
        new URLSearchParams("tab=customers&customerId=c1&detailTab=notes"),
      ),
    ).toEqual({ customerId: "c1", detailTab: "notes" });
    expect(
      parsePartnersCustomersHubParams(
        new URLSearchParams("tab=customers&customerId=c1&detailTab=nope"),
      ),
    ).toEqual({ customerId: "c1", detailTab: "core" });
  });

  it("drops foreign entity selection keys when building customers url", () => {
    const url = partnersCustomersHubUrl({
      customerId: "c1",
      detailTab: "core",
    });
    expect(url).not.toContain("vendorId=");
    expect(url).not.toContain("contactId=");
    expect(url).not.toContain("memberId=");
    expect(url).not.toContain("employeeId=");
    expect(url).not.toContain("partyType=");
  });
});
