import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("ensure-project-file-search-index", () => {
  it("ist best-effort in deploy-prod verdrahtet", () => {
    const script = readFileSync(
      resolve(process.cwd(), "scripts/prod/ensure-project-file-search-index.sh"),
      "utf8",
    );
    const deploy = readFileSync(resolve(process.cwd(), "scripts/prod/deploy-prod.sh"), "utf8");
    expect(script).toMatch(/exit 0/);
    expect(deploy).toMatch(/ensure-project-file-search-index\.sh/);
  });
});
