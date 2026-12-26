import { describe, expect, it } from "vitest";

import {
  formatSchemaInstallErrorMessage,
  isTransientSchemaInstallError,
  isTransientSchemaInstallErrorMessage,
} from "@/lib/database/schema-install-errors";

describe("formatSchemaInstallErrorMessage", () => {
  it("mappt read ECONNRESET auf eine verständliche Meldung", () => {
    const message = formatSchemaInstallErrorMessage(new Error("read ECONNRESET"));
    expect(message).not.toMatch(/ECONNRESET/i);
    expect(message).toMatch(/Datenbank|unterbrochen|erneut/i);
  });

  it("mappt Failed to fetch", () => {
    const message = formatSchemaInstallErrorMessage(new Error("Failed to fetch"));
    expect(message).not.toMatch(/Failed to fetch/i);
    expect(message).toMatch(/Server|Hintergrund|aktualisieren/i);
  });

  it("lässt bereits freundliche Texte unverändert", () => {
    const friendly = "Schema ist bereits aktuell.";
    expect(formatSchemaInstallErrorMessage(new Error(friendly))).toBe(friendly);
  });
});

describe("isTransientSchemaInstallError", () => {
  it("erkennt Socket-Abbrüche als transient", () => {
    expect(isTransientSchemaInstallError(new Error("read ECONNRESET"))).toBe(true);
    expect(isTransientSchemaInstallError(new Error("Failed to fetch"))).toBe(true);
  });

  it("erkennt formatierte Interrupt-Texte", () => {
    const message = formatSchemaInstallErrorMessage(new Error("read ECONNRESET"));
    expect(isTransientSchemaInstallErrorMessage(message)).toBe(true);
  });

  it("lässt echte Auth-Fehler nicht als transient gelten", () => {
    expect(
      isTransientSchemaInstallError(new Error("password authentication failed for user")),
    ).toBe(false);
  });
});
