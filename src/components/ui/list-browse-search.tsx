"use client";

import { ListBrowseToolbar } from "@/components/ui/list-browse-toolbar";

type Props = {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  filtersActive?: boolean;
  onResetFilters?: () => void;
  toolbarEnd?: React.ReactNode;
};

/** Globale Listen-Suche (Suche + optional Spalten + Reset). */
export function ListBrowseSearch({
  value,
  onChange,
  id = "list-browse-search",
  placeholder,
  filtersActive,
  onResetFilters,
  toolbarEnd,
}: Props) {
  return (
    <ListBrowseToolbar
      searchId={id}
      searchValue={value}
      onSearchChange={onChange}
      searchPlaceholder={placeholder}
      filtersActive={filtersActive}
      onResetFilters={onResetFilters}
      toolbarEnd={toolbarEnd}
    />
  );
}

export { BROWSE_SEARCH_INPUT_WIDTH_CLASS } from "@/components/ui/list-browse-toolbar";
