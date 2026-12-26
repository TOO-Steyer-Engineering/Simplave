/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getAreaCreateActions } from "@/lib/shell/area-create-registry";

const src = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), "utf8");

describe("Beteiligte: Mitglied hinzufügen im Erstellen-Menü", () => {
  it("registriert partner.member und projekte.member", () => {
    const partner = getAreaCreateActions("partner");
    const projekte = getAreaCreateActions("projekte");
    expect(partner.some((a) => a.id === "partner.member")).toBe(true);
    expect(projekte.some((a) => a.id === "projekte.member")).toBe(true);
    const member = partner.find((a) => a.id === "partner.member");
    expect(member?.labelKey).toBe("projects.members.addMember");
    expect(member?.permissionAnyOf).toContain("projects.manage");
  });

  it("öffnet ProjectMemberAddDialog aus den Area-Create-Hosts", () => {
    const modules = src("src/components/shell/AreaCreateDialogsModules.tsx");
    expect(modules).toContain('activeActionId === "partner.member"');
    expect(modules).toContain('activeActionId === "projekte.member"');
    expect(modules).toMatch(/ProjectMemberAddDialog|AreaCreateMemberDialog/);
  });

  it("Members-Browse hat Filter, CSV/Excel und keinen Header-Create-Button", () => {
    const client = src("src/app/(main)/dashboard/projects/members/ProjectsMembersClient.tsx");
    expect(client).not.toContain("BrowseHeaderPrimaryButton");
    expect(client).toContain("ListBrowseFiltersPopover");
    expect(client).toContain("FinanceListCsvExportActions");
    expect(client).toContain("/members/export.csv");
    expect(client).toContain("/members/export-excel.csv");
  });

  it("legt CSV- und Excel-Export-Routen unter dem Beteiligte-Hub an", () => {
    const csv = src(
      "src/app/(main)/dashboard/finance/partners/members/export.csv/route.ts",
    );
    const excel = src(
      "src/app/(main)/dashboard/finance/partners/members/export-excel.csv/route.ts",
    );
    expect(csv).toContain("projectMembersExportTable");
    expect(excel).toContain("projectMembersExportTable");
    expect(excel).toContain("\\ufeff");
  });
});
