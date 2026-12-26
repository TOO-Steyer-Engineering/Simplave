import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Der Schema-Installer erkennt eine Migration ausschliesslich an ihrem
 * Zahlen-Praefix. Zwei Dateien mit derselben Nummer sind fuer ihn dieselbe
 * Migration — die zweite wird auf einer bestehenden DB stillschweigend
 * uebersprungen. Nach dem Squash darf in database/migrations/ keine
 * historische Kollision mehr liegen.
 */

const MIGRATIONS_DIR = path.join(process.cwd(), "database", "migrations");

function versionsAusDateinamen(): Map<string, string[]> {
  const nachVersion = new Map<string, string[]>();
  for (const datei of readdirSync(MIGRATIONS_DIR)) {
    if (!datei.endsWith(".sql")) continue;
    const version = /^(\d+)_/.exec(datei)?.[1];
    if (!version) continue;
    nachVersion.set(version, [...(nachVersion.get(version) ?? []), datei]);
  }
  return nachVersion;
}

describe("Migrations-Versionsnummern", () => {
  it("vergibt keine Nummer doppelt", () => {
    const doppelte = [...versionsAusDateinamen().entries()]
      .filter(([, dateien]) => dateien.length > 1)
      .map(([version, dateien]) => `${version}: ${dateien.join(", ")}`);

    expect(
      doppelte,
      "Doppelte Versionsnummer in database/migrations/. Der Installer wuerde " +
        "eine der Dateien stillschweigend ueberspringen.",
    ).toEqual([]);
  });
});
