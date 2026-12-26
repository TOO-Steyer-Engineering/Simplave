import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const prodDir = join(process.cwd(), "scripts/prod");

describe("ensure-mail-service deploy hook", () => {
  it("Deploy aktualisiert den Mail-Dienst nach dem Tausch, ohne bei Fehlern abzubrechen", () => {
    const deploy = readFileSync(join(prodDir, "deploy-prod.sh"), "utf8");
    expect(deploy).toMatch(/ensure-mail-service\.sh" \|\| \\/);
  });

  it("baut nur bei geändertem Quell-Hash und überspringt ohne installierten Dienst", () => {
    const script = readFileSync(join(prodDir, "ensure-mail-service.sh"), "utf8");
    expect(script).toMatch(/easyerp\.mail\.src_hash/);
    expect(script).toMatch(/nicht installiert – übersprungen/);
    expect(script).toMatch(/recreate-docker-container\.py/);
  });

  it("ersetzt Container mit Rückfall auf den alten", () => {
    const recreate = readFileSync(join(prodDir, "lib/recreate-docker-container.py"), "utf8");
    expect(recreate).toMatch(/docker\("rename", backup, name\)/);
    expect(recreate).toMatch(/--health-url/);
  });
});
