import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/finance/partners/page.tsx"),
  "utf8",
);
const header = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/finance/partners/PartnerHubHeader.tsx"),
  "utf8",
);
const panel = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/finance/partners/ProjectMembersListPanel.tsx"),
  "utf8",
);

describe("partners hub members wiring", () => {
  it("page resolved tabs via partnerVisibleTabs und rendert members-Panel", () => {
    expect(page).toContain("partnerVisibleTabs");
    expect(page).toContain('case "members"');
    expect(page).toContain("ProjectMembersListPanel");
    expect(page).toContain("projects.read");
  });

  it("header nimmt tabs prop und labelt members", () => {
    const tabs = readFileSync(join(process.cwd(), "src/lib/nav/module-hub-tabs.ts"), "utf8");
    expect(header).toContain("tabs:");
    expect(header).toContain("PARTNER_TAB_NAV_KEYS");
    expect(tabs).toMatch(/PARTNER_TAB_NAV_KEYS[\s\S]*members: "nav\.arni\.mitglieder"/);
  });

  it("panel lädt members browse und mountet ProjectsMembersClient", () => {
    expect(panel).toContain("loadProjectMembersBrowseData");
    expect(panel).toContain("ProjectsMembersClient");
    expect(panel).toContain("requireProjectsRead");
  });
});
