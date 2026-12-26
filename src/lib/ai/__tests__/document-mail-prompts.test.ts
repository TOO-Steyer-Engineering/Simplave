import { describe, expect, it } from "vitest";
import {
  buildDocumentMailDraftPrompt,
  buildOrderConfirmationSubject,
} from "@/lib/ai/prompts/document-mail";
import { buildDunningDraftPrompt } from "@/lib/ai/prompts/dunning";

describe("document-mail prompts (order)", () => {
  it("baut einen Auftragsbestätigungs-Prompt mit Nummer und Summe", () => {
    const { system, prompt } = buildDocumentMailDraftPrompt({
      customerLabel: "Müller GmbH",
      documentType: "order",
      documentNumber: "AU-2026-001",
      amountLabel: "1.190,00 EUR",
      dueOrValidLabel: "2026-07-22",
      locale: "de",
    });
    expect(system).toContain("KEINE Betraege");
    expect(prompt).toContain("Auftragsbestätigung");
    expect(prompt).toContain("AU-2026-001");
    expect(prompt).toContain("1.190,00 EUR");
  });

  it("baut den Auftragsbestätigungs-Betreff", () => {
    expect(buildOrderConfirmationSubject("AU-2026-001", "Müller GmbH")).toBe(
      "Auftragsbestätigung AU-2026-001 – Müller GmbH",
    );
    expect(buildOrderConfirmationSubject("", "")).toBe("Auftragsbestätigung Auftrag – Kunde");
  });
});

// Die Signatur liefert Grussformel UND Absenderangabe. Enthielten die Entwuerfe
// beides weiterhin, stuende der Abschluss doppelt in der Mail — und genau daraus
// entstand das Artefakt "[Ihr Name/Ihre Abteilung]".
describe("Prompts enthalten keinen Abschluss", () => {
  it("verbietet Grussformel und Absenderangabe im Dokument-Mail-Prompt", () => {
    const { system } = buildDocumentMailDraftPrompt({
      customerLabel: "Kunde",
      documentType: "invoice",
      documentNumber: "RE-1",
      amountLabel: "1,00 EUR",
      locale: "de",
    });
    expect(system).toContain("KEINE Grussformel");
    expect(system).toContain("KEINE Absenderangabe");
  });

  it("verbietet Grussformel und Absenderangabe im Mahn-Prompt", () => {
    const { system } = buildDunningDraftPrompt({
      customerLabel: "Kunde",
      items: [],
      level: 1,
      locale: "de",
    });
    expect(system).toContain("KEINE Grussformel");
    expect(system).toContain("KEINE Absenderangabe");
  });

  it("legt die Gläubiger-Perspektive in beiden Prompts fest", () => {
    const doc = buildDocumentMailDraftPrompt({
      customerLabel: "Kunde",
      documentType: "invoice",
      documentNumber: "RE-1",
      amountLabel: "1,00 EUR",
      locale: "de",
    });
    const dun = buildDunningDraftPrompt({
      customerLabel: "Kunde",
      items: [],
      level: 1,
      locale: "de",
    });
    for (const system of [doc.system, dun.system]) {
      expect(system).toMatch(/Sie.*=.*Kunde/i);
      expect(system).toContain("die wir noch nicht bezahlt haben");
      expect(system).toMatch(/noch keine Zahlung/i);
    }
  });

  it("untersagt Platzhalter wie [Ihr Name] in beiden Prompts", () => {
    const doc = buildDocumentMailDraftPrompt({
      customerLabel: "Kunde",
      documentType: "invoice",
      documentNumber: "RE-1",
      amountLabel: "1,00 EUR",
      locale: "de",
    });
    const dun = buildDunningDraftPrompt({
      customerLabel: "Kunde",
      items: [],
      level: 1,
      locale: "de",
    });
    expect(doc.system).toContain("[Ihr Name]");
    expect(dun.system).toContain("[Ihr Name]");
  });
});
