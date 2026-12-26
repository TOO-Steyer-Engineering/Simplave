import { filterCollectionRows } from "@/lib/work-collections/collection-search";
import { matchesTextColumnFilter } from "@/lib/ui/text-column-filter-options";

export type CollectionBrowseRow = {
  id: string;
  name: string;
  description: string | null;
  archivedAt: string | null;
  projectIds: string[];
};

export type CollectionBrowseSort = "name" | "description" | "projects";
export type CollectionBrowseOrder = "asc" | "desc";

export const COLLECTIONS_LIST_DEFAULT_SORT: CollectionBrowseSort = "name";
export const COLLECTIONS_LIST_DEFAULT_ORDER: CollectionBrowseOrder = "asc";

export function filterCollectionBrowseRows<T extends CollectionBrowseRow>(
  rows: T[],
  options: {
    query?: string;
    showArchived?: boolean;
    filterName?: string;
    filterProjectId?: string;
  },
): T[] {
  let next = rows;
  if (!options.showArchived) {
    next = next.filter((row) => row.archivedAt === null);
  }
  if (options.filterName) {
    next = next.filter((row) => matchesTextColumnFilter(row.name, options.filterName));
  }
  const projectId = options.filterProjectId?.trim() ?? "";
  if (projectId) {
    next = next.filter((row) => row.projectIds.includes(projectId));
  }
  return filterCollectionRows(next, options.query ?? "");
}

function compareStrings(a: string | null | undefined, b: string | null | undefined): number {
  const left = (a ?? "").toLowerCase();
  const right = (b ?? "").toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function firstProjectSortKey(
  projectIds: string[],
  projectNameById: Record<string, string> | undefined,
): string {
  if (projectIds.length === 0) return "";
  const firstId = projectIds[0]!;
  return (projectNameById?.[firstId] ?? firstId).toLowerCase();
}

export function sortCollectionBrowseRows<T extends CollectionBrowseRow>(
  rows: T[],
  options: {
    sort?: string;
    order?: string;
    projectNameById?: Record<string, string>;
  },
): T[] {
  const sort = (options.sort ?? COLLECTIONS_LIST_DEFAULT_SORT) as CollectionBrowseSort;
  const order = (options.order ?? COLLECTIONS_LIST_DEFAULT_ORDER) as CollectionBrowseOrder;
  const dir = order === "desc" ? -1 : 1;

  return [...rows].sort((a, b) => {
    if (sort === "description") {
      const aEmpty = !(a.description ?? "").trim();
      const bEmpty = !(b.description ?? "").trim();
      if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
      const cmp = compareStrings(a.description, b.description);
      if (cmp !== 0) return cmp * dir;
    } else if (sort === "projects") {
      const aEmpty = a.projectIds.length === 0;
      const bEmpty = b.projectIds.length === 0;
      if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
      const cmp = compareStrings(
        firstProjectSortKey(a.projectIds, options.projectNameById),
        firstProjectSortKey(b.projectIds, options.projectNameById),
      );
      if (cmp !== 0) return cmp * dir;
    } else {
      const cmp = compareStrings(a.name, b.name);
      if (cmp !== 0) return cmp * dir;
    }
    return compareStrings(a.name, b.name) || compareStrings(a.id, b.id);
  });
}
