import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("search API projectId", () => {
  it("global und suggestions lesen projectId", () => {
    const global = readFileSync(resolve(process.cwd(), "src/app/api/search/global/route.ts"), "utf8");
    const sugg = readFileSync(
      resolve(process.cwd(), "src/app/api/search/suggestions/route.ts"),
      "utf8",
    );
    expect(global).toMatch(/parseGlobalSearchProjectIdParam/);
    expect(global).toMatch(/projectId/);
    expect(sugg).toMatch(/parseGlobalSearchProjectIdParam/);
  });
});
