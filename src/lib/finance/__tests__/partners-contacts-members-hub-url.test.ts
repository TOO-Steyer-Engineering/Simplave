/** @vitest-environment node */

import { describe, expect, it } from "vitest";
import {
  partnersContactsHubUrl,
  parsePartnersContactsHubParams,
} from "../partners-contacts-hub-url";
import {
  partnersMembersHubUrl,
  parsePartnersMembersHubParams,
} from "../partners-members-hub-url";
import { PARTNERS_ENTITY_SELECTION_KEYS } from "../partners-hub-selection";

describe("partners-contacts-hub-url", () => {
  it("includes partyType with contactId", () => {
    expect(
      partnersContactsHubUrl({
        contactId: "x1",
        partyType: "customer",
        detailTab: "notes",
      }),
    ).toBe(
      "/dashboard/finance/partners?tab=contacts&contactId=x1&partyType=customer&detailTab=notes",
    );
    expect(
      parsePartnersContactsHubParams(
        new URLSearchParams(
          "tab=contacts&contactId=x1&partyType=free&detailTab=core",
        ),
      ),
    ).toEqual({ contactId: "x1", partyType: "free", detailTab: "core" });
  });
});

describe("partners-members-hub-url", () => {
  it("builds and parses employeeId", () => {
    expect(partnersMembersHubUrl({ employeeId: "e1" })).toBe(
      "/dashboard/finance/partners?tab=members&employeeId=e1",
    );
    expect(
      parsePartnersMembersHubParams(
        new URLSearchParams("tab=members&employeeId=e1&detailTab=notes"),
      ),
    ).toEqual({ employeeId: "e1", detailTab: "notes" });
  });

  it("ignores legacy memberId in parse (selection is employeeId)", () => {
    expect(
      parsePartnersMembersHubParams(
        new URLSearchParams("tab=members&memberId=m1&detailTab=notes"),
      ),
    ).toEqual({ employeeId: "", detailTab: "notes" });
  });
});

describe("partners-hub-selection keys", () => {
  it("strips both employeeId and legacy memberId", () => {
    expect(PARTNERS_ENTITY_SELECTION_KEYS).toContain("employeeId");
    expect(PARTNERS_ENTITY_SELECTION_KEYS).toContain("memberId");
  });
});
