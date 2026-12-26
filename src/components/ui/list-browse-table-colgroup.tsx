"use client";

import * as React from "react";

import { computeListTableDisplayWidths } from "@/lib/ui/list-browse-table";
import { useListTableContainer } from "@/components/ui/list-table-layout-context";

type ColEntry = {
  id: string;
  width: number;
};

/**
 * colgroup für table-fixed Listen.
 * Spalten füllen den Container (freier Platz wird verteilt) oder behalten ihre
 * Breite und scrollen horizontal — nie kleiner als die gespeicherte Breite.
 */
export function ListBrowseTableColGroup({ columns }: { columns: ColEntry[] }) {
  const { containerWidth, setTableWidth } = useListTableContainer();

  const { columns: displayColumns, tableWidth } = React.useMemo(
    () => computeListTableDisplayWidths(columns, containerWidth),
    [columns, containerWidth],
  );

  React.useLayoutEffect(() => {
    setTableWidth(tableWidth);
  }, [tableWidth, setTableWidth]);

  return (
    <colgroup>
      {displayColumns.map((col) => (
        <col
          key={col.id}
          style={{
            width: tableWidth > 0 ? `${(col.width / tableWidth) * 100}%` : undefined,
          }}
        />
      ))}
    </colgroup>
  );
}
