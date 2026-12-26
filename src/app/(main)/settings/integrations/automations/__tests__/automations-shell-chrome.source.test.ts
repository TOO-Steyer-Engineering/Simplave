import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "src/app/(main)/settings/integrations/automations");

describe("Automations Shell-Chrome", () => {
  it("zeigt ContextTabs für Workflows/Läufe/Experte im Subheader", () => {
    const client = readFileSync(join(dir, "AutomationsClient.tsx"), "utf8");
    expect(client).toMatch(/placement=["']shell["']/);
    expect(client).toContain("ContextTabs");
    expect(client).toContain("automations.tabs.workflows");
    expect(client).toContain("automations.tabs.runs");
    expect(client).toContain("automations.tabs.expert");
  });

  it("legt Neuer Workflow ins Erstellen-Menü, nicht als Header-Primary", () => {
    const client = readFileSync(join(dir, "AutomationsClient.tsx"), "utf8");
    const section = readFileSync(join(dir, "EasyWorkflowsSection.tsx"), "utf8");
    // Registration muss im Client leben, sonst verschwindet Erstellen auf Läufe/Experte.
    expect(client).toContain("useRegisterAreaCreateActions");
    expect(client).toContain("automations.workflow");
    expect(client).toMatch(/create=1/);
    expect(section).not.toContain("useRegisterAreaCreateActions");
    expect(section).toContain("useAreaCreateActionBridge");
    expect(section).toContain("automations.workflow");
    expect(section).toMatch(/get\(["']create["']\)\s*!==\s*["']1["']/);
    expect(section).not.toContain("BrowseHeaderPrimaryButton");
  });
});
