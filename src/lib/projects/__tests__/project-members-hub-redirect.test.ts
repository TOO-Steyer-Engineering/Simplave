import { describe, expect, it } from "vitest";
import { projectMembersHubRedirectHref } from "../project-members-hub-redirect";

describe("projectMembersHubRedirectHref", () => {
  it("setzt tab=members und reicht Browse-Query durch", () => {
    expect(
      projectMembersHubRedirectHref({
        project: "p1",
        role: "lead",
        filter_employee: "Müller",
        filter_note: "x",
        sort: "project",
        order: "desc",
        ctx: "unternehmen",
      }),
    ).toBe(
      "/dashboard/finance/partners?tab=members&project=p1&role=lead&filter_employee=M%C3%BCller&filter_note=x&sort=project&order=desc",
    );
  });

  it("ohne Browse-Keys nur tab=members", () => {
    expect(projectMembersHubRedirectHref({})).toBe("/dashboard/finance/partners?tab=members");
  });
});
