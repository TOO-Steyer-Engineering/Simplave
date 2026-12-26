import { describe, expect, it } from "vitest";

import { buildRawMime } from "./compose.js";
import { normalizeMimeMessage } from "./ingest.js";

describe("MIME roundtrip (compose -> ingest)", () => {
  it("preserves recipients, subject, bodies and attachments", async () => {
    const raw = await buildRawMime({
      from: { address: "info@example.com", name: "Example Company" },
      to: [{ address: "kunde@firma.de", name: "Max Mustermann" }],
      cc: [{ address: "cc@firma.de" }],
      subject: "Angebot AN-2026-000123 — Rückfrage äöü",
      html: "<p>Sehr geehrter Herr <b>Mustermann</b>,</p><p>anbei das Angebot.</p>",
      text: "Sehr geehrter Herr Mustermann,\n\nanbei das Angebot.",
      inReplyTo: "<prev-message@firma.de>",
      references: ["<root@firma.de>", "<prev-message@firma.de>"],
      attachments: [
        {
          filename: "angebot.pdf",
          contentType: "application/pdf",
          content: Buffer.from("%PDF-1.4 fake pdf content"),
        },
      ],
    });

    const normalized = await normalizeMimeMessage(raw);

    expect(normalized.subject).toBe("Angebot AN-2026-000123 — Rückfrage äöü");
    expect(normalized.from).toEqual({
      address: "info@example.com",
      name: "Example Company",
    });
    expect(normalized.to).toEqual([{ address: "kunde@firma.de", name: "Max Mustermann" }]);
    expect(normalized.cc).toEqual([{ address: "cc@firma.de", name: null }]);
    expect(normalized.inReplyTo).toBe("<prev-message@firma.de>");
    expect(normalized.references).toContain("<root@firma.de>");
    expect(normalized.bodyText).toContain("anbei das Angebot");
    expect(normalized.bodyHtml).toContain("<b>Mustermann</b>");
    expect(normalized.snippet.length).toBeGreaterThan(0);
    expect(normalized.attachments).toHaveLength(1);
    expect(normalized.attachments[0].filename).toBe("angebot.pdf");
    expect(normalized.attachments[0].contentType).toBe("application/pdf");
    expect(normalized.attachments[0].content.toString()).toContain("%PDF-1.4");
    expect(normalized.internetMessageId).toBeTruthy();
  });

  it("handles plain inbound message without html or attachments", async () => {
    const raw = Buffer.from(
      [
        "From: absender@example.com",
        "To: empfaenger@example.com",
        "Subject: Test",
        "Message-ID: <abc123@example.com>",
        "Date: Tue, 07 Jul 2026 10:00:00 +0200",
        "Content-Type: text/plain; charset=utf-8",
        "",
        "Nur Text.",
      ].join("\r\n"),
    );

    const normalized = await normalizeMimeMessage(raw);
    expect(normalized.subject).toBe("Test");
    expect(normalized.internetMessageId).toBe("<abc123@example.com>");
    expect(normalized.bodyText).toBe("Nur Text.");
    expect(normalized.bodyHtml).toBeNull();
    expect(normalized.attachments).toHaveLength(0);
    expect(normalized.date?.toISOString()).toBe("2026-07-07T08:00:00.000Z");
  });
});
