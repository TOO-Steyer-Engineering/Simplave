import { describe, expect, it } from "vitest";
import {
  buildDocumentMailDraftPrompt,
  buildInvoiceReminderSubject,
} from "@/lib/ai/prompts/document-mail";

/**
 * Der Rechnungs-Mail-Pfad ignorierte die Mahnstufe vollstaendig: eine seit
 * Monaten ueberfaellige Rechnung mit zwei versendeten Mahnungen bekam
 * dieselbe freundliche Erst-Erinnerung wie ein frischer Faelligkeitsfall.
 * Die Stufe stammt aus finance.dunning_notices (status='sent').
 */
describe("Mahnstufe im Rechnungs-Mail-Pfad", () => {
  describe("buildInvoiceReminderSubject", () => {
    it("Stufe 1 bleibt die freundliche Zahlungserinnerung", () => {
      expect(buildInvoiceReminderSubject("RE-1", "Müller GmbH", 1)).toBe(
        "Zahlungserinnerung – RE-1 – Müller GmbH",
      );
    });

    it("Stufe 2 ist die zweite Mahnung", () => {
      expect(buildInvoiceReminderSubject("RE-1", "Müller GmbH", 2)).toBe(
        "2. Mahnung – RE-1 – Müller GmbH",
      );
    });

    it("Stufe 3 ist die letzte Mahnung", () => {
      expect(buildInvoiceReminderSubject("RE-1", "Müller GmbH", 3)).toBe(
        "Letzte Mahnung – RE-1 – Müller GmbH",
      );
    });

    it("ohne Stufe verhaelt sich der Betreff wie bisher", () => {
      expect(buildInvoiceReminderSubject("RE-1", "Müller GmbH")).toBe(
        "Zahlungserinnerung – RE-1 – Müller GmbH",
      );
    });
  });

  describe("buildDocumentMailDraftPrompt", () => {
    function invoicePrompt(level?: number) {
      return buildDocumentMailDraftPrompt({
        customerLabel: "Müller GmbH",
        documentType: "invoice",
        documentNumber: "RE-1",
        amountLabel: "1.000,00 EUR",
        dueOrValidLabel: "2026-04-07",
        dunningLevel: level,
        locale: "de",
      });
    }

    it("gibt die Tonalitaet der Stufe vor", () => {
      expect(invoicePrompt(1).prompt).toContain("freundliche");
      expect(invoicePrompt(2).prompt).toContain("deutlicher");
      expect(invoicePrompt(3).prompt).toContain("letzte Mahnung");
    });

    it("nennt dem Modell die bisher versendeten Mahnungen", () => {
      expect(invoicePrompt(3).prompt).toContain("Mahnstufe: 3");
    });

    // Beobachtet: bei Stufe 3 schrieb das Modell "vor dem Wechsel zur
    // juristischen Verfolgung". Die allgemeine Regel im System-Prompt reichte
    // dafuer nicht.
    it("untersagt ab Stufe 2 ausdruecklich die Ankuendigung rechtlicher Schritte", () => {
      expect(invoicePrompt(2).prompt).toContain("KEINE rechtlichen Schritte");
      expect(invoicePrompt(3).prompt).toContain("KEINE rechtlichen Schritte");
      expect(invoicePrompt(1).prompt).not.toContain("KEINE rechtlichen Schritte");
    });

    it("bleibt ohne Stufe bei der Erst-Erinnerung", () => {
      const { prompt } = invoicePrompt(undefined);
      expect(prompt).toContain("freundliche");
      expect(prompt).not.toContain("letzte Mahnung");
    });

    // Andere Dokumenttypen kennen keine Mahnstufe.
    it("laesst Angebot und Auftrag unberuehrt", () => {
      const offer = buildDocumentMailDraftPrompt({
        customerLabel: "Müller GmbH",
        documentType: "offer",
        documentNumber: "AN-1",
        amountLabel: "1,00 EUR",
        locale: "de",
      });
      expect(offer.prompt).not.toContain("Mahnstufe");
    });
  });
});
