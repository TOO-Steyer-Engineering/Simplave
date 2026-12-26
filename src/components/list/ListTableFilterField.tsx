import type { ReactNode } from "react";
import { LIST_TABLE_FILTER_LABEL_CLASS } from "@/components/list/list-table-filters-classes";
import { Label } from "@/components/ui/label";

type Props = {
  id: string;
  label: ReactNode;
  children: ReactNode;
};

/** Einzelnes Filterfeld mit kleinem Label über dem Control (Select, Date, …). */
export function ListTableFilterField({ id, label, children }: Props) {
  return (
    <div>
      <Label className={LIST_TABLE_FILTER_LABEL_CLASS} htmlFor={id}>
        {label}
      </Label>
      {children}
    </div>
  );
}
