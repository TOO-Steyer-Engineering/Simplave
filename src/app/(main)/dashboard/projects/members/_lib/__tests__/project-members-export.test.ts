/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { projectMembersExportTable } from "../project-members-export";
import type { ProjectMemberBrowseRow } from "../project-members-types";

const row: ProjectMemberBrowseRow = {
  id: "m1",
  projectId: "p1",
  projectCode: "P-1",
  projectName: "Alpha",
  projectIsActive: true,
  employeeId: "e1",
  employeeFirstName: "Ada",
  employeeLastName: "Lovelace",
  employeeNumber: "1001",
  employeeIsActive: true,
  memberRole: "worker",
  vendorId: null,
  vendorName: null,
  comment: "Note",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-02-01T00:00:00.000Z",
};

describe("projectMembersExportTable", () => {
  it("schreibt Header und Zeile für den CSV-Export", () => {
    const table = projectMembersExportTable([row]);
    expect(table[0]).toEqual([
      "project_code",
      "project_name",
      "employee_last_name",
      "employee_first_name",
      "employee_number",
      "member_role",
      "vendor_name",
      "note",
      "updated_at",
    ]);
    expect(table[1]).toEqual([
      "P-1",
      "Alpha",
      "Lovelace",
      "Ada",
      "1001",
      "worker",
      "",
      "Note",
      "2026-02-01T00:00:00.000Z",
    ]);
  });
});
