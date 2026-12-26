import { describe, expect, it } from "vitest";

import {
  buildDunningSubject,
  correctDunningPayerPerspective,
  formatDunningBodyLineBreaks,
  normalizeDunningDraftBody,
  parseDunningDraftOutput,
} from "../parse-dunning-draft";

describe("parseDunningDraftOutput", () => {
  it("splits Betreff line from body", () => {
    const raw = "Betreff: 2. Mahnung – Müller GmbH\n\nSehr geehrte Damen und Herren,\n\nbitte zahlen Sie.";
    const parsed = parseDunningDraftOutput(raw);
    expect(parsed.subject).toBe("2. Mahnung – Müller GmbH");
    expect(parsed.bodyText).toContain("Sehr geehrte");
    expect(parsed.bodyText).not.toContain("Betreff:");
  });

  it("strips markdown-wrapped inline Betreff before body", () => {
    const raw =
      "**Betreff: Erinnerung zu offenen Rechnungen** Sehr geehrte Damen und Herren, wir möchten Sie hinweisen: - Rechnung RE-1";
    const parsed = parseDunningDraftOutput(raw);
    expect(parsed.subject).toBe("Erinnerung zu offenen Rechnungen");
    expect(parsed.bodyText).toContain("Sehr geehrte");
    expect(parsed.bodyText).not.toContain("Betreff:");
    expect(parsed.bodyText).toContain("- Rechnung RE-1");
  });

  it("falls back to template subject when missing", () => {
    const parsed = parseDunningDraftOutput("Sehr geehrte Damen und Herren,\n\nText.");
    expect(parsed.subject).toBe("");
    expect(parsed.bodyText).toContain("Sehr geehrte");
  });
});

describe("formatDunningBodyLineBreaks", () => {
  it("inserts breaks before inline bullet lists", () => {
    const formatted = formatDunningBodyLineBreaks(
      "Sehr geehrte Damen und Herren, wir weisen hin: - Rechnung RE-1 - Rechnung RE-2",
    );
    expect(formatted).toContain("Sehr geehrte Damen und Herren,\n\n");
    expect(formatted).toContain(":\n\n- Rechnung RE-1");
  });

  it("setzt Aufzählungen auch dann auf eigene Zeilen, wenn schon Umbrüche existieren", () => {
    const formatted = formatDunningBodyLineBreaks(
      "Sehr geehrte Damen und Herren,\nwir weisen hin: - Rechnung RE-1 - Rechnung RE-2\nGesamtsumme 10 EUR.",
    );
    expect(formatted).toContain("Damen und Herren,\n\n");
    expect(formatted).toMatch(/:\n\n- Rechnung RE-1\n- Rechnung RE-2\n\nGesamtsumme/);
  });
});

describe("parseDunningDraftOutput HTML", () => {
  it("wandelt Rechnungslisten in HTML-Listen und entfernt den Namens-Platzhalter", () => {
    const parsed = parseDunningDraftOutput(
      [
        "Sehr geehrte Damen und Herren,",
        "Bitte finden Sie unten die offenen Posten:",
        "- Rechnung RE-1: offen 10.00 EUR, 43 Tage überfällig",
        "- Rechnung RE-2: offen 20.00 EUR, 18 Tage überfällig",
        "Gesamtsumme der offenen Posten beträgt 30.00 EUR.",
        "Mit freundlichen Grüßen,",
        "Ihr Name",
      ].join("\n"),
    );
    expect(parsed.bodyText).not.toContain("Ihr Name");
    expect(parsed.bodyText).not.toMatch(/freundlichen Gr/i);
    expect(parsed.bodyHtml).toContain("<ul>");
    expect(parsed.bodyHtml).toContain("<li>Rechnung RE-1: offen 10.00 EUR, 43 Tage überfällig</li>");
    expect(parsed.bodyHtml).toContain("<li>Rechnung RE-2: offen 20.00 EUR, 18 Tage überfällig</li>");
    expect(parsed.bodyHtml).not.toContain("Ihr Name");
  });
});

describe("normalizeDunningDraftBody", () => {
  it("returns body without subject line", () => {
    expect(
      normalizeDunningDraftBody("Betreff: Test\n\nSehr geehrte Damen und Herren,\n\nText."),
    ).toBe("Sehr geehrte Damen und Herren,\n\nText.");
  });
});

describe("buildDunningSubject", () => {
  it("maps level to German templates", () => {
    expect(buildDunningSubject(1, "Müller GmbH")).toBe("Zahlungserinnerung – Müller GmbH");
    expect(buildDunningSubject(2, "Müller GmbH")).toBe("2. Mahnung – Müller GmbH");
    expect(buildDunningSubject(3, "Müller GmbH")).toBe("Letzte Mahnung – Müller GmbH");
  });
});

/**
 * Das lokale 7B-Modell verdreht die Zahler-Perspektive: "wir" (Absender/
 * Gläubiger) wird zum Subjekt von "nicht bezahlt" — obwohl der Kunde schuldet.
 * Prompt-Regeln allein reichen bei diesem Modell nicht (vgl. stripTrailingSignOff).
 */
describe("correctDunningPayerPerspective", () => {
  it("stellt 'die wir noch nicht bezahlt haben' auf den Kunden um", () => {
    const input =
      "wir möchten Sie freundlich darauf hinweisen, dass es offene Rechnungen gibt, die wir noch nicht bezahlt haben. Bitte finden Sie unten eine detaillierte Liste der offenstehenden Posten:";
    const out = correctDunningPayerPerspective(input);
    expect(out).toContain("die Sie noch nicht bezahlt haben");
    expect(out).not.toMatch(/die wir noch nicht bezahlt haben/i);
    expect(out).toContain("wir möchten Sie freundlich darauf hinweisen");
  });

  it("korrigiert nahe Varianten (beglichen, bisher, welche)", () => {
    expect(correctDunningPayerPerspective("Posten, welche wir bisher nicht beglichen haben.")).toBe(
      "Posten, welche Sie bisher nicht beglichen haben.",
    );
    expect(
      correctDunningPayerPerspective("dass wir die Rechnung noch nicht ausgeglichen haben"),
    ).toBe("dass Sie die Rechnung noch nicht ausgeglichen haben");
  });

  it("laesst korrekte Gläubiger-Formulierungen unveraendert", () => {
    const ok =
      "wir haben noch keine Zahlung von Ihnen erhalten. Bitte gleichen Sie die offenen Rechnungen aus.";
    expect(correctDunningPayerPerspective(ok)).toBe(ok);
  });
});

describe("parseDunningDraftOutput korrigiert die Zahler-Perspektive", () => {
  it("wendet die Korrektur auf den gespeicherten Fliesstext an", () => {
    const parsed = parseDunningDraftOutput(
      "Sehr geehrte Damen und Herren,\n\nEs gibt offene Rechnungen, die wir noch nicht bezahlt haben.",
    );
    expect(parsed.bodyText).toContain("die Sie noch nicht bezahlt haben");
    expect(parsed.bodyText).not.toMatch(/die wir noch nicht bezahlt haben/i);
  });
});
