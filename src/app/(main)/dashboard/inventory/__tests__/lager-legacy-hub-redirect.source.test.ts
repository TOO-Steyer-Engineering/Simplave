import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");

const LEAF_PAGES = [
  ["articles", "articles"],
  ["stock", "stock"],
  ["movements", "movements"],
  ["transfers", "transfers"],
  ["reservations", "reservations"],
  ["counts", "counts"],
] as const;

describe("Lager Legacy-Blätter bleiben im Hub", () => {
  it.each(LEAF_PAGES)("%s/page.tsx leitet ohne embeddedInHub in den Lager-Hub um", (folder, tab) => {
    const src = readFileSync(join(dir, folder, "page.tsx"), "utf8");
    expect(src).toMatch(/embeddedInHub/);
    expect(src).toMatch(/lagerLegacySearchToHubHref/);
    expect(src).toMatch(new RegExp(`lagerLegacySearchToHubHref\\("${tab}"`));
    expect(src).toMatch(/if\s*\(\s*!embeddedInHub\s*\)/);
  });

  it("leitet Artikel-/Bestands-Saves auf Hub-Tabs zurück", () => {
    const actions = readFileSync(join(dir, "articles/actions.ts"), "utf8");
    expect(actions).toMatch(/lagerHubHref/);
    expect(actions).toMatch(/lagerHubHref\("articles"/);
    expect(actions).toMatch(/lagerHubHref\("stock"/);
    expect(actions).toMatch(/lagerHubHref\("movements"/);
    expect(actions).toMatch(/lagerHubHref\("transfers"/);
    expect(actions).toMatch(/lagerHubHref\("reservations"/);
    expect(actions).toMatch(/lagerHubHref\("counts"/);
    expect(actions).not.toMatch(/Routes\.inventory\.articles\}\?ok=/);
    expect(actions).not.toMatch(/redirectError\(\s*\n?\s*Routes\.inventory/);
    expect(actions).toMatch(/revalidatePath\(Routes\.inventory\.root\)/);
  });
});
