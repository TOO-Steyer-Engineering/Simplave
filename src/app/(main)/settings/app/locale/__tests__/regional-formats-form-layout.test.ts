import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../RegionalFormatsForm.tsx"),
  "utf8",
);

describe("RegionalFormatsForm layout", () => {
  it("ordnet die vier Felder als 2+2-Raster, nicht untereinander", () => {
    expect(source).toMatch(/grid[\s\S]*sm:grid-cols-2/);
    expect(source).not.toMatch(/<form[^>]*className="max-w-md space-y-4"/);
  });
});
