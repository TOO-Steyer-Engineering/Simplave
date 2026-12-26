import { describe, expect, it } from "vitest";

import {
  fillFinanceMailTemplate,
  greetingKind,
  resolveFinanceMailText,
  templateFromFilledText,
  withFinanceMailText,
} from "@/lib/finance/document-mail-template";

const values = {
  anrede: "Sehr geehrter Herr Manis,",
  nummer: "AN-2026-0041",
  brutto: "1.166,00 €",
  gueltig_bis: "30.11.2026",
  betreff: "",
  absender: "Max Mustermann",
};

describe("document mail template", () => {
  it("füllt Platzhalter und lässt unbekannte stehen", () => {
    expect(fillFinanceMailTemplate("{anrede}\n\nAngebot {nummer} über {brutto} {foo}", values)).toBe(
      "Sehr geehrter Herr Manis,\n\nAngebot AN-2026-0041 über 1.166,00 € {foo}",
    );
  });

  it("lässt einen Satzteil mit leerem Wert weg", () => {
    expect(
      fillFinanceMailTemplate("Angebot {nummer} über {brutto} brutto, gültig bis {gueltig_bis}.", { ...values, gueltig_bis: "" }),
    ).toBe("Angebot AN-2026-0041 über 1.166,00 € brutto.");
    expect(fillFinanceMailTemplate("for {brutto} (gross), valid until {gueltig_bis}.", values)).toBe(
      "for 1.166,00 € (gross), valid until 30.11.2026.",
    );
  });

  it("entfernt den hängenden Strich bei leerem Betreff", () => {
    expect(fillFinanceMailTemplate("Angebot {nummer} – {betreff}", values)).toBe("Angebot AN-2026-0041");
  });

  it("führt einen geänderten Text in eine Vorlage zurück", () => {
    const filled = "Sehr geehrter Herr Manis,\n\nhier unser Angebot AN-2026-0041 (1.166,00 €), gültig bis 30.11.2026.\nMax Mustermann";
    expect(templateFromFilledText(filled, values)).toBe(
      "{anrede}\n\nhier unser Angebot {nummer} ({brutto}), gültig bis {gueltig_bis}.\n{absender}",
    );
  });

  it("erkennt die Anrede in mehreren Sprachen", () => {
    expect(greetingKind("Herr")).toBe("male");
    expect(greetingKind("Mrs.")).toBe("female");
    expect(greetingKind("Госпожа")).toBe("female");
    expect(greetingKind("Dr.")).toBe("neutral");
    expect(greetingKind(null)).toBe("neutral");
  });

  it("nimmt gespeicherte Texte je Sprache und fällt feldweise zurück", () => {
    const fallback = { subject: "S", body: "B" };
    const stored = withFinanceMailText({}, "offer", "de", { subject: "Eigener Betreff", body: "" });
    expect(resolveFinanceMailText(stored, "offer", "de", fallback)).toEqual({ subject: "Eigener Betreff", body: "B" });
    expect(resolveFinanceMailText(stored, "offer", "en", fallback)).toEqual(fallback);
    expect(withFinanceMailText(stored, "offer", "de", null)).toEqual({});
  });
});

describe("Bestellnummer des Kunden im Mailtext", () => {
  it("setzt sie ein oder lässt den Zusatz ganz weg", async () => {
    const { fillFinanceMailTemplate } = await import("@/lib/finance/document-mail-template");
    const tpl = "Auftragsbestätigung {nummer} zu Ihrer Bestellung {bestellnummer} – {betreff}";
    expect(fillFinanceMailTemplate(tpl, { nummer: "AB-1", bestellnummer: "4500123456", betreff: "Linie AS31" })).toBe(
      "Auftragsbestätigung AB-1 zu Ihrer Bestellung 4500123456 – Linie AS31",
    );
    expect(fillFinanceMailTemplate(tpl, { nummer: "AB-1", bestellnummer: "", betreff: "Linie AS31" })).toBe(
      "Auftragsbestätigung AB-1 – Linie AS31",
    );
  });
});
