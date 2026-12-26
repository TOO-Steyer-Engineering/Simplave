import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));

describe("smoke_setup_tenant_and_user.mjs (dry run)", () => {
  it("exits 0 and mentions documents actors env when SMOKE_ENABLE_DOCUMENTS_ACTORS=1", () => {
    const out = execSync("node scripts/smoke_setup_tenant_and_user.mjs", {
      cwd: repoRoot,
      encoding: "utf-8",
      env: {
        ...process.env,
        SMOKE_DRY_RUN: "1",
        SMOKE_ENABLE_DOCUMENTS_ACTORS: "1",
      },
    });
    expect(out).toContain("DRY RUN");
    expect(out).toContain("SMOKE_DOCUMENTS_ACTORS_PASSWORD");
    expect(out).toContain("manage/read/none");
  });
});
