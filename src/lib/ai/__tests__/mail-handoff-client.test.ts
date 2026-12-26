import { describe, expect, it } from "vitest";

import { prefillToCompose } from "../mail-handoff-client";
import type { MailHandoffPrepareResult } from "../mail-prefill-types";

describe("prefillToCompose", () => {
  it("maps server prefill to compose prefill", () => {
    const prefill: MailHandoffPrepareResult["prefill"] = {
      to: [{ address: "billing@example.com", name: "Billing" }],
      subject: "Zahlungserinnerung",
      bodyHtml: "<p>Hallo</p>",
      bodyText: "Hallo",
      entityLink: { entityType: "customer", entityId: "c1" },
      recipientHints: [
        {
          email: "billing@example.com",
          source: "invoice_email",
          label: "Rechnungsempfänger (Stamm)",
        },
      ],
      ccSuggestions: [],
      aiDraftId: "draft-1",
    };

    expect(prefillToCompose(prefill)).toEqual({
      to: prefill.to,
      subject: prefill.subject,
      bodyHtml: prefill.bodyHtml,
      bodyText: prefill.bodyText,
      entityLink: prefill.entityLink,
      recipientHints: prefill.recipientHints,
      ccSuggestions: prefill.ccSuggestions,
      aiDraftId: prefill.aiDraftId,
    });
  });
});
