import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const prodDir = join(process.cwd(), "scripts/prod");

describe("ensure-gotrue-sessions deploy hook", () => {
  it("Deploy gleicht die Sitzungsdauer des Anmelde-Dienstes ab, ohne bei Fehlern abzubrechen", () => {
    const deploy = readFileSync(join(prodDir, "deploy-prod.sh"), "utf8");
    expect(deploy).toMatch(/ensure-gotrue-sessions\.sh" \|\| \\/);
  });

  it("gleiche Werte wie beim Einrichten, Secrets nur per env-Datei, Rückfall auf alten Container", () => {
    const script = readFileSync(join(prodDir, "ensure-gotrue-sessions.sh"), "utf8");
    const docker = readFileSync(join(process.cwd(), "src/lib/runtime/docker.server.ts"), "utf8");
    const inactivity = /GOTRUE_SESSIONS_INACTIVITY_TIMEOUT:-(\w+)/.exec(script)?.[1];
    const timebox = /GOTRUE_SESSIONS_TIMEBOX:-(\w+)/.exec(script)?.[1];
    expect(docker).toContain(`GOTRUE_SESSIONS_INACTIVITY_TIMEOUT=\${shellEscape("${inactivity}")}`);
    expect(docker).toContain(`GOTRUE_SESSIONS_TIMEBOX=\${shellEscape("${timebox}")}`);
    expect(script).toContain("--env-file");
    expect(script).toMatch(/docker rename "\$backup" "\$CONTAINER"/);
  });
});
