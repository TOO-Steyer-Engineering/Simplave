import { describe, expect, it } from "vitest";

import { detectDunningIntent, extractDunningLevel } from "@/lib/ai/dunning-intent";
import { detectDocumentIntent } from "@/lib/ai/document-task-schemas";
import { groundExtractedSlots } from "@/lib/ai/prompts/document-task";

const MSG = "Atinel ist mit einer Rechnung in Verzug, schreibe mir einen Email Entwurf mit zahlungserrinnerung";

describe("Zahlungserinnerung statt neuer Rechnung", () => {
  it("erkennt die Mahnung trotz Tippfehler und liest den Kunden vom Satzanfang", () => {
    const intent = detectDunningIntent(MSG);
    expect(intent?.kind).toBe("create");
    expect(intent?.customerName).toBe("Atinel");
    expect(extractDunningLevel(MSG)).toBe(1);
  });

  it("startet dafür keinen Rechnungs-Task", () => {
    expect(detectDocumentIntent(MSG)).toBeNull();
    expect(detectDocumentIntent("Schreib eine Mail zur Rechnung an Müller")).toBeNull();
    expect(detectDocumentIntent("Erstelle Rechnung für Müller GmbH")).toBe("invoice");
  });

  it("Mahnungs-Abfragen bleiben Abfragen", () => {
    expect(detectDunningIntent("Welche Kunden sind in Verzug?")?.kind).toBe("query");
  });
});

describe("groundExtractedSlots", () => {
  it("verwirft erfundene Belegnummern, Positionen und Währung", () => {
    const out = groundExtractedSlots(
      {
        customer_name: "Atinel",
        offer_number: "INV-123456",
        order_number: "ORD-987654",
        reason: "Regular Invoice",
        currency_code: "EUR",
        line_items: [{ description: "Service A", quantity: 1, unit_price_net: 500, tax_rate_bps: 700 }],
        due_date: "2026-12-27",
      },
      "Atinel",
    );
    expect(out).toEqual({ customer_name: "Atinel" });
  });

  it("behält Werte, die in der Nachricht stehen", () => {
    const out = groundExtractedSlots(
      {
        line_items: [{ description: "Montage", quantity: 2, unit_price_net: 1200, tax_rate_bps: 1900 }],
        currency_code: "EUR",
        offer_number: "AN-2026-00012",
      },
      "2 Tage Montage à 1.200 € netto, zu Angebot AN-2026-00012",
    );
    expect(out.line_items).toHaveLength(1);
    expect(out.currency_code).toBe("EUR");
    expect(out.offer_number).toBe("AN-2026-00012");
  });
});
