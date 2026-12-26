import type { ProjectMemberBrowseRow } from "./project-members-types";
import { matchesTextColumnFilter } from "@/lib/ui/text-column-filter-options";

export type ProjectMembersBrowseQuery = {
  project: string;
  role: string;
  filter_employee: string;
  filter_note: string;
  sort: "project" | "employee" | "updatedAt" | "note";
  order: "asc" | "desc";
};

export const PROJECT_MEMBERS_DEFAULT_QUERY: ProjectMembersBrowseQuery = {
  project: "",
  role: "",
  filter_employee: "",
  filter_note: "",
  sort: "employee",
  order: "asc",
};

export function projectMemberEmployeeDisplayName(row: ProjectMemberBrowseRow): string {
  return `${row.employeeLastName}, ${row.employeeFirstName}`.trim();
}

export function parseProjectMembersBrowseQuery(
  sp: Record<string, string | undefined>,
): ProjectMembersBrowseQuery {
  const sortRaw = sp.sort ?? "employee";
  const sort =
    sortRaw === "project" || sortRaw === "updatedAt" || sortRaw === "note"
      ? sortRaw
      : "employee";
  return {
    project: sp.project ?? "",
    role: sp.role ?? "",
    filter_employee: sp.filter_employee ?? "",
    filter_note: sp.filter_note ?? "",
    sort,
    order: sp.order === "desc" ? "desc" : "asc",
  };
}

export function projectMembersFiltersActive(query: ProjectMembersBrowseQuery): boolean {
  return Boolean(
    query.project ||
      query.role ||
      query.filter_employee ||
      query.filter_note ||
      query.sort !== "employee" ||
      query.order !== "asc",
  );
}

type FilterArgs = {
  query: string;
  projectId: string;
  role: string;
  filter_employee?: string;
  filter_note?: string;
};

export function filterProjectMemberRows(
  rows: ProjectMemberBrowseRow[],
  args: FilterArgs,
): ProjectMemberBrowseRow[] {
  const q = args.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (args.projectId && row.projectId !== args.projectId) return false;
    if (args.role && row.memberRole !== args.role) return false;
    if (!matchesTextColumnFilter(projectMemberEmployeeDisplayName(row), args.filter_employee)) {
      return false;
    }
    if (!matchesTextColumnFilter(row.comment, args.filter_note)) return false;
    if (!q) return true;
    const haystack = [
      row.projectName,
      row.projectCode ?? "",
      row.employeeFirstName,
      row.employeeLastName,
      row.employeeNumber ?? "",
      row.memberRole,
      row.vendorName ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function sortProjectMemberRows(
  rows: ProjectMemberBrowseRow[],
  sort: ProjectMembersBrowseQuery["sort"],
  order: ProjectMembersBrowseQuery["order"],
): ProjectMemberBrowseRow[] {
  const dir = order === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    let cmp = 0;
    if (sort === "project") {
      cmp = (a.projectName || "").localeCompare(b.projectName || "", undefined, {
        sensitivity: "base",
      });
    } else if (sort === "updatedAt") {
      cmp = a.updatedAt.localeCompare(b.updatedAt);
    } else if (sort === "note") {
      cmp = (a.comment ?? "").localeCompare(b.comment ?? "", undefined, { sensitivity: "base" });
    } else {
      cmp = employeeSortKey(a).localeCompare(employeeSortKey(b), undefined, {
        sensitivity: "base",
      });
    }
    return cmp * dir;
  });
}

function employeeSortKey(row: ProjectMemberBrowseRow) {
  return `${row.employeeLastName} ${row.employeeFirstName}`.trim();
}

/** One person with all their project memberships (Beteiligte hub list/detail). */
export type MemberPersonAggregate = {
  employeeId: string;
  employeeFirstName: string;
  employeeLastName: string;
  employeeNumber: string | null;
  employeeIsActive: boolean;
  memberships: ProjectMemberBrowseRow[];
};

export function memberPersonDisplayName(person: MemberPersonAggregate): string {
  return `${person.employeeLastName}, ${person.employeeFirstName}`.trim();
}

export function aggregateProjectMembersByEmployee(
  rows: ProjectMemberBrowseRow[],
): MemberPersonAggregate[] {
  const map = new Map<string, MemberPersonAggregate>();
  for (const row of rows) {
    const existing = map.get(row.employeeId);
    if (existing) {
      existing.memberships.push(row);
      continue;
    }
    map.set(row.employeeId, {
      employeeId: row.employeeId,
      employeeFirstName: row.employeeFirstName,
      employeeLastName: row.employeeLastName,
      employeeNumber: row.employeeNumber,
      employeeIsActive: row.employeeIsActive,
      memberships: [row],
    });
  }

  return [...map.values()]
    .map((person) => ({
      ...person,
      memberships: [...person.memberships].sort((a, b) =>
        (a.projectName || "").localeCompare(b.projectName || "", undefined, {
          sensitivity: "base",
        }),
      ),
    }))
    .sort((a, b) =>
      memberPersonDisplayName(a).localeCompare(memberPersonDisplayName(b), undefined, {
        sensitivity: "base",
      }),
    );
}

export function findMemberPersonAggregate(
  rows: ProjectMemberBrowseRow[],
  employeeId: string,
): MemberPersonAggregate | null {
  if (!employeeId) return null;
  const memberships = rows.filter((row) => row.employeeId === employeeId);
  if (memberships.length === 0) return null;
  return aggregateProjectMembersByEmployee(memberships)[0] ?? null;
}
