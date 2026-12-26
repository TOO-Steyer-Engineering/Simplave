import type { ReactNode } from "react";
import { LIST_TABLE_FILTERS_BAR_CLASS } from "@/components/list/list-table-filters-classes";

type Props = {
  children: ReactNode;
};

/** Horizontale Filterleiste: Suche links, Selects/Datumsfelder rechts daneben, Umbruch bei schmalem Viewport. */
export function ListTableFiltersBar({ children }: Props) {
  return <div className={LIST_TABLE_FILTERS_BAR_CLASS}>{children}</div>;
}
