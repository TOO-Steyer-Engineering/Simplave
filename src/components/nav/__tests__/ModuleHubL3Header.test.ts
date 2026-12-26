import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const header = readFileSync(join(dir, "../ModuleHubL3Header.tsx"), "utf8");
const projectHeader = readFileSync(
  join(dir, "../../../app/(main)/dashboard/projects/[projectId]/ProjectDetailHeader.tsx"),
  "utf8",
);
const settingsBar = readFileSync(join(dir, "../../settings/SettingsClusterTabbar.tsx"), "utf8");
const adminHub = readFileSync(
  join(dir, "../../../app/(main)/company/AdminHubHeader.tsx"),
  "utf8",
);

describe("L3/L4 ContextTabs sitzen im Shell-Subheader", () => {
  it("ModuleHubL3Header portiert Tabs ins Subheader-Portal", () => {
    expect(header).toMatch(/placement=["']shell["']/);
    expect(header).not.toMatch(/border-b pb-3/);
  });

  it("Settings-Cluster folgt dem Shell-Subheader-Muster", () => {
    expect(settingsBar).toMatch(/placement=["']shell["']/);
    expect(settingsBar).not.toMatch(/border-b pb-3/);
  });

  it("Projekt-Detail rendert L3-Tabs im Split-Panel auf Desktop und im Phone-Dock auf Mobile", () => {
    expect(projectHeader).toMatch(/ShellTabChromeNavigation/);
    expect(projectHeader).toMatch(/placement=["']shell["']/);
    expect(projectHeader).toMatch(/useIsMobile/);
    expect(projectHeader).not.toMatch(/PageShellHeader/);
    expect(projectHeader).not.toMatch(/PROJECT_HUB_PANEL_HEAD_CLASS/);
    expect(projectHeader).not.toMatch(/className="border-b pb-3"/);
  });

  it("Admin-Hub portiert Cluster-Navigation ins Shell-Subheader statt Doppel-Tabs", () => {
    expect(adminHub).toMatch(/ContextTabs/);
    expect(adminHub).toMatch(/placement=["']shell["']/);
    expect(adminHub).not.toMatch(/border-b pb-3/);
  });
});
