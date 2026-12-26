/** @vitest-environment node */

import { describe, expect, it } from "vitest";
import type { ProjectMemberBrowseRow } from "../project-members-types";
import {
  aggregateProjectMembersByEmployee,
  findMemberPersonAggregate,
} from "../project-members-client-query";

function row(
  overrides: Partial<ProjectMemberBrowseRow> &
    Pick<ProjectMemberBrowseRow, "id" | "projectId" | "employeeId">,
): ProjectMemberBrowseRow {
  return {
    projectCode: null,
    projectName: "P",
    projectIsActive: true,
    employeeFirstName: "Ada",
    employeeLastName: "Lovelace",
    employeeNumber: "E1",
    employeeIsActive: true,
    memberRole: "worker",
    vendorId: null,
    vendorName: null,
    comment: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("aggregateProjectMembersByEmployee", () => {
  it("groups memberships by employeeId and sorts persons", () => {
    const persons = aggregateProjectMembersByEmployee([
      row({
        id: "m2",
        projectId: "p2",
        projectName: "Beta",
        employeeId: "e2",
        employeeFirstName: "Bob",
        employeeLastName: "Baker",
      }),
      row({
        id: "m1",
        projectId: "p1",
        projectName: "Alpha",
        employeeId: "e1",
      }),
      row({
        id: "m3",
        projectId: "p3",
        projectName: "Gamma",
        employeeId: "e1",
      }),
    ]);

    expect(persons).toHaveLength(2);
    expect(persons[0]?.employeeId).toBe("e2");
    expect(persons[1]?.employeeId).toBe("e1");
    expect(persons[1]?.memberships.map((m) => m.projectName)).toEqual([
      "Alpha",
      "Gamma",
    ]);
  });

  it("findMemberPersonAggregate returns null when missing", () => {
    expect(findMemberPersonAggregate([], "e1")).toBeNull();
    const found = findMemberPersonAggregate(
      [row({ id: "m1", projectId: "p1", employeeId: "e1", projectName: "X" })],
      "e1",
    );
    expect(found?.memberships).toHaveLength(1);
  });
});
