import { describe, expect, it } from "vitest";
import { stripTrailingSignOff } from "@/lib/ai/parse-dunning-draft";

/**
 * Die Signatur liefert Grussformel und Absender. Das lokale 7B-Modell haelt
 * sich nicht zuverlaessig an die Prompt-Regel und schreibt trotzdem einen
 * Abschluss — teils sogar einen Platzhalter wie "[Automatische Signatur]".
 * Deshalb wird der Abschluss deterministisch entfernt.
 */
describe("stripTrailingSignOff", () => {
  it("entfernt Grussformel und Platzhalter am Ende", () => {
    const out = stripTrailingSignOff(
      "Sehr geehrte Damen und Herren,\n\nBitte gleichen Sie aus.\n\nVielen Dank und freundliche Grüße\n[Automatische Signatur]",
    );
    expect(out).toBe("Sehr geehrte Damen und Herren,\n\nBitte gleichen Sie aus.");
  });

  it("entfernt 'Mit freundlichen Grüßen' samt Namenszeile in Klammern", () => {
    const out = stripTrailingSignOff("Text.\n\nMit freundlichen Grüßen\n[Ihr Name/Ihre Abteilung]");
    expect(out).toBe("Text.");
  });

  it("entfernt den ungekammerten Platzhalter 'Ihr Name' samt Grussformel", () => {
    const out = stripTrailingSignOff(
      "Bitte gleichen Sie die offenen Posten aus.\n\nMit freundlichen Grüßen,\nIhr Name",
    );
    expect(out).toBe("Bitte gleichen Sie die offenen Posten aus.");
    expect(out).not.toContain("Ihr Name");
    expect(out).not.toMatch(/freundlichen Gr/i);
  });

  it("entfernt mehrere Abschlusszeilen hintereinander", () => {
    const out = stripTrailingSignOff("Text.\n\nBeste Grüße\n\nViele Grüße\n[X]");
    expect(out).toBe("Text.");
  });

  it("laesst einen Text ohne Abschluss unveraendert", () => {
    const input = "Sehr geehrte Damen und Herren,\n\nBitte gleichen Sie die Rechnung aus.";
    expect(stripTrailingSignOff(input)).toBe(input);
  });

  // Darf keine Sachaussagen fressen, die zufaellig "Dank" enthalten.
  it("entfernt keine inhaltlichen Zeilen", () => {
    const input = "Wir danken fuer die gute Zusammenarbeit und bitten um Ausgleich.";
    expect(stripTrailingSignOff(input)).toBe(input);
  });

  it("behaelt die Anrede, auch wenn sonst nichts uebrig bliebe", () => {
    expect(stripTrailingSignOff("Mit freundlichen Grüßen")).toBe("");
  });

  it("kommt mit leerem Text zurecht", () => {
    expect(stripTrailingSignOff("")).toBe("");
  });
});
