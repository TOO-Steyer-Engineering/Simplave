import type { ProjectMemberBrowseRow } from "./project-members-types";

export const PROJECT_MEMBERS_EXPORT_HEADERS = [
  "project_code",
  "project_name",
  "employee_last_name",
  "employee_first_name",
  "employee_number",
  "member_role",
  "vendor_name",
  "note",
  "updated_at",
] as const;

function cell(value: string | null | undefined): string {
  return value ?? "";
}

export function projectMembersExportTable(rows: ProjectMemberBrowseRow[]): string[][] {
  return [
    [...PROJECT_MEMBERS_EXPORT_HEADERS],
    ...rows.map((row) => [
      cell(row.projectCode),
      row.projectName,
      row.employeeLastName,
      row.employeeFirstName,
      cell(row.employeeNumber),
      row.memberRole,
      cell(row.vendorName),
      cell(row.comment),
      row.updatedAt,
    ]),
  ];
}
