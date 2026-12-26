import { describe, expect, it } from "vitest";

import { BACKUP_FILE_PATTERN, createLocalTarget } from "@/lib/backup/targets/local.server";

describe("BACKUP_FILE_PATTERN", () => {
  it("erkennt gültige Sicherungsnamen", () => {
    expect(BACKUP_FILE_PATTERN.test("backup-2026-07-26-0300.zip")).toBe(true);
  });

  it("weist Pfadwechsel zurück", () => {
    expect(BACKUP_FILE_PATTERN.test("../../etc/passwd")).toBe(false);
    expect(BACKUP_FILE_PATTERN.test("backup-2026-07-26-0300.zip/../x")).toBe(false);
  });

  it("weist fremde Dateien zurück", () => {
    expect(BACKUP_FILE_PATTERN.test("urlaubsfotos.zip")).toBe(false);
    expect(BACKUP_FILE_PATTERN.test("backup-2026-07-26.zip")).toBe(false);
  });
});

describe("Namensprüfung in createLocalTarget", () => {
  const target = createLocalTarget("/beliebig/nicht-vorhanden");
  const maliciousNames = ["../../etc/passwd", "urlaubsfotos.zip"];

  it.each(maliciousNames)("resolvePath wirft bei bösartigem Namen %s", (name) => {
    expect(() => target.resolvePath(name)).toThrow();
  });

  it.each(maliciousNames)("remove weist bösartigen Namen %s zurück", async (name) => {
    await expect(target.remove(name)).rejects.toThrow();
  });

  it.each(maliciousNames)("openRead weist bösartigen Namen %s zurück", async (name) => {
    await expect(target.openRead(name)).rejects.toThrow();
  });

  it("resolvePath liefert für einen gültigen Namen einen Pfad im Zielverzeichnis", () => {
    expect(() => target.resolvePath("backup-2026-07-26-0300.zip")).not.toThrow();
    expect(target.resolvePath("backup-2026-07-26-0300.zip")).toBe(
      "/beliebig/nicht-vorhanden/backup-2026-07-26-0300.zip",
    );
  });
});
