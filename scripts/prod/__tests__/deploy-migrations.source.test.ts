import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const deploy = readFileSync(join(process.cwd(), "scripts/prod/deploy-prod.sh"), "utf8");

describe("Deploy wendet Migrationen an", () => {
  it("nach dem Build und vor dem Tausch", () => {
    const main = deploy.slice(deploy.indexOf("main() {"));
    const build = main.indexOf("npm_install_and_build_staging");
    const migrate = main.indexOf("apply_migrations_staging");
    const swap = main.indexOf("swap_with_livekit");
    expect(build).toBeGreaterThan(-1);
    expect(migrate).toBeGreaterThan(build);
    expect(swap).toBeGreaterThan(migrate);
  });

  it("nutzt das Migrationsskript, bricht bei Fehlern vor dem Tausch ab und ist abschaltbar", () => {
    expect(deploy).toMatch(/tsx scripts\/apply-pending-migrations\.ts\); then\n\s+die "Migrationen fehlgeschlagen/);
    expect(deploy).toMatch(/SKIP_MIGRATIONS="\$\{SKIP_MIGRATIONS:-0\}"/);
  });
});
