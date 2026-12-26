import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("NotesClient q filter", () => {
  it("liest q aus searchParams", () => {
    const src = readFileSync(
      resolve(process.cwd(), "src/app/(main)/dashboard/notes/NotesClient.tsx"),
      "utf8",
    );
    expect(src).toMatch(/searchParams\.get\("q"\)/);
    const explorer = readFileSync(
      resolve(process.cwd(), "src/lib/notes/wiki-explorer.ts"),
      "utf8",
    );
    expect(explorer).toMatch(/content_text/);
  });
});
