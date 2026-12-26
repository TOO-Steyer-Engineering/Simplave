"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  mergeProjectsListParams,
  parseProjectsListParams,
  projectsListUrl,
  type ProjectsListUrlParams,
} from "./projects-list-url";

/** Navigiert mit Merge aus aktueller URL — Filter/Sort bleiben kombinierbar. */
export function useProjectsListNav() {
  const router = useRouter();
  const searchParams = useSearchParams();

  return function navigate(patch: Partial<ProjectsListUrlParams>) {
    const current = parseProjectsListParams(searchParams);
    router.replace(projectsListUrl(mergeProjectsListParams(current, patch)), {
      scroll: false,
    });
  };
}

export function toggleProjectsListSort(
  current: ProjectsListUrlParams,
  column: string,
  defaultOrder: "asc" | "desc" = "asc",
): Partial<ProjectsListUrlParams> {
  const sort = current.sort ?? "name";
  const order = current.order ?? "asc";
  if (sort === column) {
    return { sort: column, order: order === "asc" ? "desc" : "asc" };
  }
  return { sort: column, order: defaultOrder };
}
