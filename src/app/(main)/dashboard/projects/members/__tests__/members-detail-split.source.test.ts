/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const membersDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const partnersDir = join(membersDir, "../../finance/partners");

function read(relativeFromMembers: string) {
  return readFileSync(join(membersDir, relativeFromMembers), "utf8");
}

describe("Members Beteiligte detail-split wiring", () => {
  it("ProjectMembersListPanel uses employeeId hubParams and legacy memberId redirect", () => {
    const panel = readFileSync(join(partnersDir, "ProjectMembersListPanel.tsx"), "utf8");
    expect(panel).toContain("parsePartnersMembersHubParams");
    expect(panel).toContain("hubParams={hubParams}");
    expect(panel).toContain("employeeId?: string");
    expect(panel).toContain("memberId?: string");
    expect(panel).toContain('next.set("employeeId"');
    expect(panel).not.toContain("selectedDetail=");
  });

  it("partners hub types include employeeId", () => {
    const page = readFileSync(join(partnersDir, "page.tsx"), "utf8");
    expect(page).toContain("employeeId?: string");
    expect(page).toContain("ProjectMembersListPanel searchParams={searchParams}");
  });

  it("ProjectsMembersClient uses person Item-list when hubParams set", () => {
    const client = read("ProjectsMembersClient.tsx");
    expect(client).toContain("ResizablePanelGroup");
    expect(client).toContain("MemberDetailPanel");
    expect(client).toContain("MembersBrowseList");
    expect(client).toContain("aggregateProjectMembersByEmployee");
    expect(client).toContain("usePartnersMembersHubNav");
    expect(client).toContain("HUB_SHELL_CLASS");
    expect(client).toContain("hubSplit");
    expect(client).toContain("selectPerson");
    expect(client).toContain("hubParams?.employeeId");
    expect(client).toContain("onSaveNotes");
    expect(client).not.toContain("onUpdateNote=");
  });

  it("hub split list does not mount AppTable when hubParams set", () => {
    const client = read("ProjectsMembersClient.tsx");
    // Table remains for project-detail folder (!hubSplit); hub path uses MembersBrowseList.
    expect(client).toContain("hubPersonList");
    expect(client).toMatch(/hubSplit \? \([\s\S]*hubPersonList[\s\S]*\) : \([\s\S]*listTable/);
  });

  it("MemberDetailPanel exposes multi-project core/notes and HR deep-link", () => {
    const panel = read("MemberDetailPanel.tsx");
    expect(panel).toContain('tab === "core"');
    expect(panel).toContain('tab === "notes"');
    expect(panel).toContain("Routes.hr.employee");
    expect(panel).toContain("finance.partners.selectMember");
    expect(panel).toContain("data.memberships");
    expect(panel).toContain("ProjectMemberRoleBadgeSelect");
  });

  it("MemberDetailPanel notes use live draft + Speichern (not blur autosave)", () => {
    const panel = read("MemberDetailPanel.tsx");
    expect(panel).toContain("noteDrafts");
    expect(panel).toContain("onSaveNotes");
    expect(panel).toContain('t("common.save")');
    expect(panel).toContain("notesDirty");
    expect(panel).not.toContain("onBlur");
    expect(panel).not.toContain("onUpdateNote");
  });

  it("MembersBrowseList is person Item chrome without empty filter header", () => {
    const list = read("MembersBrowseList.tsx");
    expect(list).toContain("ItemGroup");
    expect(list).toContain("common.projectCount");
    expect(list).toContain("onSelect(person.employeeId)");
    expect(list).toContain("headerActions?: ReactNode");
    expect(list).toContain("{headerActions ? (");
  });
});
