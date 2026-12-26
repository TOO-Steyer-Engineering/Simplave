import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const mainShell = readFileSync(new URL("../MainShell.tsx", import.meta.url), "utf8");

/**
 * Der frühere Zurück-Knopf leitete die Elternseite aus der Adresse ab (resolveShellBackHref) und
 * wurde entfernt. Seit Dezember 2026 gibt es wieder einen, auf Wunsch des Nutzers: er folgt dem
 * tatsächlichen Weg dieser Sitzung (recordBackVisit) und nennt die vorige Seite beim Namen.
 */
describe("MainShell shell back", () => {
  it("leitet den Zurück-Knopf nicht mehr aus der Adresse ab", () => {
    expect(mainShell).not.toContain("resolveShellBackHref");
  });

  it("nutzt den Sitzungsverlauf für den Zurück-Knopf", () => {
    expect(mainShell).toContain("recordBackVisit");
    expect(mainShell).toContain("<ShellBackButton");
  });
});
