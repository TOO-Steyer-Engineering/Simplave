import { describe, expect, it } from "vitest";

import { resolveHandoffSubjectFallback } from "../mail-handoff-service.server";

/**
 * Regressionsschutz für Fix 3 (AS1-Review): Der Betreff-Fallback im
 * Mail-Handoff kannte "order" bisher nicht und fiel fälschlich auf den
 * Rechnungs-Betreff zurück. Diese Tests decken alle vier Fälle ab und
 * belegen, dass dunning/offer/invoice unverändert bleiben.
 */
describe("resolveHandoffSubjectFallback", () => {
  it("dunning: nutzt den Mahnstufen-Betreff (unverändert)", () => {
    expect(
      resolveHandoffSubjectFallback({
        kind: "dunning",
        customerName: "Müller GmbH",
        dunningLevel: 2,
      }),
    ).toBe("2. Mahnung – Müller GmbH");
  });

  it("document_send/offer: nutzt den Angebots-Betreff (unverändert)", () => {
    expect(
      resolveHandoffSubjectFallback({
        kind: "document_send",
        documentType: "offer",
        documentNumber: "ANG-2026-0001",
        customerName: "Test GmbH",
        dunningLevel: 1,
      }),
    ).toBe("Angebot ANG-2026-0001 – Test GmbH");
  });

  it("document_send/invoice: nutzt den Zahlungserinnerungs-Betreff (unverändert)", () => {
    expect(
      resolveHandoffSubjectFallback({
        kind: "document_send",
        documentType: "invoice",
        documentNumber: "RE-2026-0001",
        customerName: "Nordbau AG",
        dunningLevel: 1,
      }),
    ).toBe("Zahlungserinnerung – RE-2026-0001 – Nordbau AG");
  });

  it("document_send/order: nutzt den Auftragsbestätigung-Betreff (Fix 3, neu)", () => {
    expect(
      resolveHandoffSubjectFallback({
        kind: "document_send",
        documentType: "order",
        documentNumber: "AU-2026-001",
        customerName: "Müller GmbH",
        dunningLevel: 1,
      }),
    ).toBe("Auftragsbestätigung AU-2026-001 – Müller GmbH");
  });
});
