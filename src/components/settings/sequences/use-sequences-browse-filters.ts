"use client";

import { useMemo, useState } from "react";

type SequenceRowLike = { id: string; is_active: boolean };

export function useSequencesBrowseFilters<T extends SequenceRowLike>(sequences: T[]) {
  const [statusFilter, setStatusFilter] = useState("");
  const [idSortOrder, setIdSortOrder] = useState<"asc" | "desc" | null>("desc");

  const filtered = useMemo(() => {
    let list = sequences;
    if (statusFilter === "active") list = list.filter((s) => s.is_active);
    else if (statusFilter === "inactive") list = list.filter((s) => !s.is_active);

    if (idSortOrder) {
      list = [...list].sort((a, b) => {
        const cmp = a.id.localeCompare(b.id);
        return idSortOrder === "asc" ? cmp : -cmp;
      });
    }
    return list;
  }, [sequences, statusFilter, idSortOrder]);

  const filtersActive = statusFilter !== "" || idSortOrder !== "desc";

  function resetFilters() {
    setStatusFilter("");
    setIdSortOrder("desc");
  }

  const headerControls = {
    idSortActive: idSortOrder != null,
    idSortOrder: idSortOrder ?? "desc",
    onSortAsc: () => setIdSortOrder("asc"),
    onSortDesc: () => setIdSortOrder("desc"),
    statusFilter,
    onStatusFilterChange: setStatusFilter,
  };

  return { filtered, headerControls, filtersActive, resetFilters };
}
