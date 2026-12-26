import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const prodDir = join(process.cwd(), "scripts/prod");
const deploy = readFileSync(join(prodDir, "deploy-prod.sh"), "utf8");
const laptop = readFileSync(join(prodDir, "deploy-from-laptop.sh"), "utf8");
const excludes = readFileSync(join(prodDir, "rsync-excludes.txt"), "utf8");

describe("deploy: npm ci und Build-Stempel (Deploy-Fehler Oktober 2026)", () => {
  it("vergleicht mit dem installierten Stand, nicht mit Live/package-lock.json", () => {
    expect(deploy).toMatch(/installed_hash="\$\(installed_lock_hash "\$APP_DIR"\)"/);
    expect(deploy).not.toMatch(/live_hash="\$\(lockfile_digest "\$live_lock"\)"/);
    expect(deploy).toMatch(/node_modules_satisfies_package_json "\$APP_DIR" "\$STAGING_DIR"/);
  });

  it("schreibt den Marker nicht über einen Hardlink in Live", () => {
    expect(deploy).toMatch(/write_lock_marker\(\) \{[\s\S]*?rm -f "\$marker"/);
    expect(deploy).not.toMatch(/copy_tree_fast "\$src" "\$dest" "node_modules"\n\s*lockfile_digest/);
  });

  it("setzt den Build-Stempel erst nach gelungenem Tausch", () => {
    expect(laptop).toMatch(/build-stamp\.pending\.json/);
    expect(laptop).not.toMatch(/"\$REPO_ROOT\/build-stamp\.json"/);
    expect(deploy).toMatch(/promote_build_stamp\(\) \{/);
    expect(deploy).toMatch(/else\n\s*promote_build_stamp/);
    expect(excludes).toMatch(/^build-stamp\.json$/m);
  });
});
