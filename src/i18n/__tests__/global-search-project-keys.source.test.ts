import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const locales = ["de", "en", "es", "fr", "it", "nl", "pl", "ru"] as const;

describe("global search project i18n keys", () => {
  it("hat thisProject und Datei/Wiki-Kinds in allen Locales", () => {
    for (const loc of locales) {
      const src = readFileSync(resolve(process.cwd(), `src/i18n/messages/${loc}.ts`), "utf8");
      expect(src).toMatch(/thisProject:/);
      expect(src).toMatch(/placeholderInProject:/);
      expect(src).toMatch(/ariaLabelInProject:/);
      expect(src).toMatch(/kindsExpand:/);
      expect(src).toMatch(/kindsCollapse:/);
      expect(src).toMatch(/wiki_note:/);
    }
  });
});
