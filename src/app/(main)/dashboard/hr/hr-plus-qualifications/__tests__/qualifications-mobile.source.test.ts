import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");
const page = readFileSync(join(dir, "page.tsx"), "utf8");
const back = readFileSync(join(dir, "QualificationsBackButton.tsx"), "utf8");

describe("HR+ Qualifikationen Mobile-Kopf und Kennzahlen", () => {
  it("blendet HR+ und CSV-Import im Seitenkopf auf dem Phone aus und zeigt Zurück", () => {
    expect(back).toContain("BackButton");
    expect(back).toContain('personalHubHref("overview")');
    expect(back).toContain("common.back");
    expect(page).toContain("QualificationsBackButton");
    expect(page).toMatch(/hidden sm:flex[\s\S]*dashboard\.personnel\.hrPlus\.label/);
    expect(page).toMatch(
      /ShellPageTitle[\s\S]*trailing[\s\S]*qualificationsImport[\s\S]*csvImport/,
    );
    expect(page).not.toMatch(
      /flex items-start justify-between gap-4[\s\S]*csvImport/,
    );
  });

  it("zeigt Ablaufend in den Kacheln wie das Dashboard, nicht nur Abgelaufen", () => {
    expect(page).toContain("expiringCount");
    expect(page).toContain("statusExpiring");
    expect(page).toContain('status=EXPIRING');
    expect(page).toContain("statusExpired");
    expect(page).toContain("qualification_catalog:hr_plus_qualification_catalog");
  });
});
