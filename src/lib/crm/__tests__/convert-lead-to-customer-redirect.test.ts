import { describe, expect, it } from "vitest";
import { convertLeadToCustomerRedirectHref } from "../convert-lead-to-customer-redirect";

describe("convertLeadToCustomerRedirectHref", () => {
  it("öffnet den Finance-Kunden wenn Finance-Lesen da ist", () => {
    expect(
      convertLeadToCustomerRedirectHref({
        leadId: "lead-1",
        customerId: "cust-1",
        alreadyLinked: false,
        canFinanceRead: true,
      }),
    ).toBe("/dashboard/finance/customers/cust-1?ok=converted");
    expect(
      convertLeadToCustomerRedirectHref({
        leadId: "lead-1",
        customerId: "cust-1",
        alreadyLinked: true,
        canFinanceRead: true,
      }),
    ).toBe("/dashboard/finance/customers/cust-1?ok=exists");
  });

  it("bleibt auf dem Lead ohne Finance-Lesen", () => {
    expect(
      convertLeadToCustomerRedirectHref({
        leadId: "lead-1",
        customerId: "cust-1",
        alreadyLinked: false,
        canFinanceRead: false,
      }),
    ).toBe("/dashboard/crm/leads/lead-1?ok=converted");
    expect(
      convertLeadToCustomerRedirectHref({
        leadId: "lead-1",
        customerId: "cust-1",
        alreadyLinked: true,
        canFinanceRead: false,
      }),
    ).toBe("/dashboard/crm/leads/lead-1?ok=exists");
  });
});
