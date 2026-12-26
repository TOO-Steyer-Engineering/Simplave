import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const layoutPath = join(dirname(fileURLToPath(import.meta.url)), "..", "layout.tsx");

describe("Finance layout i18n", () => {
  it("verschachtelt keinen I18nProvider (MainShell liefert locale+messages)", () => {
    const src = readFileSync(layoutPath, "utf8");
    expect(src).not.toContain("I18nProvider");
    expect(src).not.toContain("getServerTranslator");
  });
});
