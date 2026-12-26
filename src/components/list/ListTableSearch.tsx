"use client";

import { useT } from "@/i18n/useT";
import { LIST_TABLE_SEARCH_WIDTH_CLASS } from "@/components/list/list-table-filters-classes";
import { Input } from "@/components/ui/input";

type Props = {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
};

/** Clientseitige Volltextsuche — erstes Element in der Filterleiste, ohne Label. */
export function ListTableSearch({
  value,
  onChange,
  id = "list-table-search",
  placeholder,
}: Props) {
  const t = useT();

  return (
    <Input
      id={id}
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder ?? t("common.searchAllContent")}
      className={LIST_TABLE_SEARCH_WIDTH_CLASS}
      autoComplete="off"
    />
  );
}
