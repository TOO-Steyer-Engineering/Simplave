import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const handbook = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../SupportDocsHandbook.tsx"),
  "utf8",
);

describe("SupportDocsHandbook search field", () => {
  it("nutzt das Input-Chrome, damit die Such-SVG den Text nicht überdeckt", () => {
    expect(handbook).toMatch(/from "@\/components\/ui\/input"/);
    expect(handbook).toMatch(/type="search"/);
    expect(handbook).toMatch(/\bpl-9\b/);
    expect(handbook).toMatch(/pointer-events-none/);
  });
});
