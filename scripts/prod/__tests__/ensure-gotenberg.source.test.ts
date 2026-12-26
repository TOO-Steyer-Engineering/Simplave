import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const prodDir = join(process.cwd(), "scripts/prod");

describe("ensure-gotenberg deploy hook", () => {
  it("Deploy richtet den PDF-Drucker ein, ohne bei Fehlern abzubrechen", () => {
    const deploy = readFileSync(join(prodDir, "deploy-prod.sh"), "utf8");
    expect(deploy).toMatch(/ensure-gotenberg\.sh" \|\| \\/);
  });

  it("festes Image, nur lokal erreichbar, mit Rückfall auf den alten Container", () => {
    const script = readFileSync(join(prodDir, "ensure-gotenberg.sh"), "utf8");
    expect(script).toMatch(/gotenberg\/gotenberg:\d+\.\d+\.\d+/);
    expect(script).toMatch(/-p "127\.0\.0\.1:\$\{PORT\}:3000"/);
    expect(script).toMatch(/docker rename "\$backup" "\$CONTAINER"/);
  });
});

describe("mail-smoke deploy hook", () => {
  it("liest das Dienst-Token unter dem Schlüssel, den die App schreibt (mail)", () => {
    const script = readFileSync(join(prodDir, "mail-smoke.sh"), "utf8");
    const runtime = readFileSync(join(process.cwd(), "src/lib/database/runtime.server.ts"), "utf8");
    expect(runtime).toMatch(/\n  mail\?: StoredMailServiceConfig \| null;/);
    expect(script).toContain('c.get("mail")');
  });
});
