import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const prodDir = join(process.cwd(), "scripts/prod");

describe("ensure-project-folder-templates deploy hook", () => {
  it("Deploy ruft das Skript, das Skript macht kein Service-MKCOL", () => {
    const deploy = readFileSync(join(prodDir, "deploy-prod.sh"), "utf8");
    const script = readFileSync(join(prodDir, "ensure-project-folder-templates.sh"), "utf8");
    expect(deploy).toMatch(/ensure-project-folder-templates\.sh/);
    expect(script).toMatch(/kein Service-MKCOL/);
    expect(script).toMatch(/exit 0/);
    expect(script).not.toMatch(/webdav|createFolder/i);
  });
});
