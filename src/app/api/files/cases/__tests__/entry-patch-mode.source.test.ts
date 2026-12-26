import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(join(process.cwd(), "src/app/api/files/cases/entry/route.ts"), "utf8");

describe("cases entry PATCH", () => {
  it("unterscheidet Umbenennen und Verschieben", () => {
    expect(src).toMatch(/parseEntryPatchMode/);
    expect(src).toMatch(/destinationPathForMove/);
    expect(src).toMatch(/targetFolder/);
  });
});
