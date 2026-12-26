import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "src/app/(main)/settings/integrations/automations");

describe("Automations expert open-in-new-tab", () => {
  it("liegt im Shell-Header, nicht in einer Extra-Leiste über dem Editor", () => {
    const page = readFileSync(join(dir, "AutomationsPage.tsx"), "utf8");
    const client = readFileSync(join(dir, "AutomationsClient.tsx"), "utf8");

    expect(page).toContain("TreePageHeader");
    expect(page).toContain("automations.editor.openNewTab");
    expect(page).toContain("status.editorPath");
    expect(page).toMatch(/actions=\{/);

    expect(client).not.toContain("automations.editor.openNewTab");
    expect(client).not.toMatch(/justify-end border-b/);
  });
});
