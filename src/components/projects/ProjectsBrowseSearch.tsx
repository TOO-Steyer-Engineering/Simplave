"use client";

import { ListBrowseToolbar } from "@/components/ui/list-browse-toolbar";

type Props = {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  filtersActive?: boolean;
  onResetFilters?: () => void;
  toolbarEnd?: React.ReactNode;
};

/** @deprecated Nutze `ListBrowseSearch` — Alias für Abwärtskompatibilität. */
export function ProjectsBrowseSearch({
  value,
  onChange,
  id = "projects-browse-search",
  filtersActive,
  onResetFilters,
  toolbarEnd,
}: Props) {
  return (
    <ListBrowseToolbar
      searchId={id}
      searchValue={value}
      onSearchChange={onChange}
      filtersActive={filtersActive}
      onResetFilters={onResetFilters}
      toolbarEnd={toolbarEnd}
    />
  );
}

export { BROWSE_SEARCH_INPUT_WIDTH_CLASS } from "@/components/ui/list-browse-toolbar";
export { ListBrowseSearch } from "@/components/ui/list-browse-search";
