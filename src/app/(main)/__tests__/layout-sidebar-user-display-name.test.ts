import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layout = readFileSync(new URL("../layout.tsx", import.meta.url), "utf8");

describe("Main layout sidebar user name", () => {
  it("lädt Vor- und Nachname vom Mitarbeiter und blendet die E-Mail aus dem Footer-Namen", () => {
    expect(layout).toContain("resolveEmployeeShellIdentity");
    expect(layout).toMatch(/select\("id, first_name, last_name"\)|firstName: chrome\.employeeIdentity\.firstName/);
    expect(layout).toContain("select(\"avatar_url, display_name\")");
    expect(layout).toContain("userDisplayName={userDisplayName}");
    expect(layout).toContain("sidebarUserDisplayName");
  });

  it("blockiert das Layout nicht mit Heute-Band, ARNI-Projekten und nachgelagerten Create-Permissions", () => {
    expect(layout).not.toContain("loadHeuteBand");
    expect(layout).not.toContain("loadArniSidebarProjects");
    expect(layout).toMatch(/loadMainLayoutChromeParallel\(\{[\s\S]*createPermissions:/);
    expect(layout).not.toContain("createPermissionFlags");
    expect(layout).toMatch(/const \{ t, locale, messages \} = chrome\.translator/);
    expect(layout).toMatch(/<I18nProvider locale=\{locale\} messages=\{messages\}>/);
    expect(layout).toContain('switchTenant: t("nav.switchTenant")');
    expect(layout).toContain('manageTenants: t("nav.manageTenants")');
  });
});
