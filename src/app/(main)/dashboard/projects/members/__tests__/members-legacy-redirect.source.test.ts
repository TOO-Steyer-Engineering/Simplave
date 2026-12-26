import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/projects/members/page.tsx"),
  "utf8",
);

describe("projects members legacy redirect", () => {
  it("redirected via projectMembersHubRedirectHref und lädt keine Browse-Daten mehr", () => {
    expect(page).toContain("projectMembersHubRedirectHref");
    expect(page).toContain("redirect(");
    expect(page).not.toContain("loadProjectMembersBrowseData");
    expect(page).not.toContain("ProjectsMembersClient");
  });
});
