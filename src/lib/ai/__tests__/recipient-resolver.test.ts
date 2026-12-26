import { describe, expect, it } from "vitest";

import { resolveMailRecipients } from "../recipient-resolver";

describe("resolveMailRecipients", () => {
  it("prefers invoice_email over customer email", () => {
    const result = resolveMailRecipients({
      invoiceEmail: "buchhaltung@kunde.de",
      customerEmail: "info@kunde.de",
      primaryContact: null,
      billingContacts: [],
      historyTo: [],
      historyCc: [],
    });
    expect(result.to[0]?.address).toBe("buchhaltung@kunde.de");
    expect(result.hints[0]?.source).toBe("invoice_email");
  });

  it("falls back to history when no stammdaten email", () => {
    const result = resolveMailRecipients({
      invoiceEmail: null,
      customerEmail: null,
      primaryContact: null,
      billingContacts: [],
      historyTo: [{ email: "ap@kunde.de", lastUsedAt: "2026-06-01", usedFor: "invoice" }],
      historyCc: [],
    });
    expect(result.to[0]?.address).toBe("ap@kunde.de");
    expect(result.hints[0]?.source).toBe("history");
  });

  it("exposes cc suggestions without auto-filling cc", () => {
    const result = resolveMailRecipients({
      invoiceEmail: "buchhaltung@kunde.de",
      customerEmail: null,
      primaryContact: null,
      billingContacts: [],
      historyTo: [],
      historyCc: [{ email: "gf@kunde.de", lastUsedAt: "2026-05-01" }],
    });
    expect(result.to).toHaveLength(1);
    expect(result.ccSuggestions[0]?.email).toBe("gf@kunde.de");
  });
});
