/** @vitest-environment node */

import { describe, expect, it } from "vitest";
import {
  DEFAULT_VENDOR_DETAIL_TAB,
  mergePartnersVendorsHubParams,
  partnersVendorsHubUrl,
  parsePartnersVendorsHubParams,
  VENDOR_DETAIL_TABS,
} from "../partners-vendors-hub-url";

describe("partners-vendors-hub-url", () => {
  it("exposes vendor detail tabs including bank", () => {
    expect(VENDOR_DETAIL_TABS).toEqual([
      "core",
      "documents",
      "projects",
      "address",
      "bank",
      "contacts",
      "notes",
    ]);
    expect(DEFAULT_VENDOR_DETAIL_TAB).toBe("core");
  });

  it("builds and parses vendors hub urls", () => {
    expect(
      partnersVendorsHubUrl({ vendorId: "v1", detailTab: "bank" }),
    ).toBe("/dashboard/finance/partners?tab=vendors&vendorId=v1&detailTab=bank");
    expect(
      parsePartnersVendorsHubParams(
        new URLSearchParams("tab=vendors&vendorId=v1&detailTab=bank"),
      ),
    ).toEqual({ vendorId: "v1", detailTab: "bank" });
  });

  it("merges hub params patches", () => {
    expect(
      mergePartnersVendorsHubParams(
        { vendorId: "v1", detailTab: "core" },
        { detailTab: "bank" },
      ),
    ).toEqual({ vendorId: "v1", detailTab: "bank" });
  });
});
