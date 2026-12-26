import { describe, expect, it } from "vitest";

import { leadNoticeMessageKey } from "../[leadId]/lead-notice";

describe("leadNoticeMessageKey", () => {
  it("returns null without parameters", () => {
    expect(leadNoticeMessageKey({})).toBeNull();
  });

  it("maps the success code", () => {
    expect(leadNoticeMessageKey({ ok: "activity_added" })).toEqual({
      tone: "success",
      key: "crm.leads.notice.activityAdded",
    });
  });

  it("maps every error code that can reach this page", () => {
    expect(leadNoticeMessageKey({ error: "activity_failed" })?.key).toBe(
      "crm.leads.notice.activityFailed",
    );
    expect(leadNoticeMessageKey({ error: "customer_failed" })?.key).toBe(
      "crm.leads.notice.customerFailed",
    );
    expect(leadNoticeMessageKey({ error: "opportunity_failed" })?.key).toBe(
      "crm.leads.notice.opportunityFailed",
    );
  });

  it("maps the createLeadFromDialog/updateLead codes (Review-Befund I2)", () => {
    expect(leadNoticeMessageKey({ ok: "created" })).toEqual({
      tone: "success",
      key: "crm.leads.notice.created",
    });
    expect(leadNoticeMessageKey({ ok: "updated" })).toEqual({
      tone: "success",
      key: "saveState.feedback.saved",
    });
    expect(leadNoticeMessageKey({ error: "company_required" })).toEqual({
      tone: "error",
      key: "crm.leads.errors.companyRequired",
    });
    expect(leadNoticeMessageKey({ error: "update_failed" })).toEqual({
      tone: "error",
      key: "saveState.feedback.saveFailed",
    });
  });

  it("uses the error tone for error codes", () => {
    expect(leadNoticeMessageKey({ error: "customer_failed" })?.tone).toBe("error");
  });

  it("ignores unknown codes instead of echoing them", () => {
    expect(leadNoticeMessageKey({ error: "boom" })).toBeNull();
    expect(leadNoticeMessageKey({ ok: "whatever" })).toBeNull();
  });

  it("lets error win when both are present", () => {
    expect(leadNoticeMessageKey({ ok: "activity_added", error: "customer_failed" })).toEqual({
      tone: "error",
      key: "crm.leads.notice.customerFailed",
    });
  });

  it("maps convert-to-customer codes that stay on the lead page", () => {
    expect(leadNoticeMessageKey({ ok: "converted" })).toEqual({
      tone: "success",
      key: "crm.leads.notice.convertedToCustomer",
    });
    expect(leadNoticeMessageKey({ ok: "exists" })).toEqual({
      tone: "success",
      key: "crm.leads.notice.customerExists",
    });
  });
});
