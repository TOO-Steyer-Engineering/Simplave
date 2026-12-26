"use client";

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { TableColumnSortIcon } from "@/components/ui/app-table-column-header";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { LIST_TABLE_SCROLL_CLASS } from "@/lib/ui/list-table-patterns";
import { CardShell } from "@/lib/ui/card-shell";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type DataTableProps<TData, TValue> = {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  className?: string;
  shellClassName?: string;
  scrollable?: boolean;
  emptyMessage?: React.ReactNode;
};

/**
 * shadcn Data-Table-Pattern (TanStack Table + Table-Primitives).
 * @see https://ui.shadcn.com/docs/components/radix/data-table
 */
export function DataTable<TData, TValue>({
  columns,
  data,
  className,
  shellClassName,
  scrollable = true,
  emptyMessage = "Keine Einträge.",
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <CardShell className={cn("w-full min-w-0 gap-0 overflow-hidden border-0 bg-transparent py-0 shadow-none ring-0", shellClassName)}>
      <div
        data-slot="data-table-scroll"
        className={cn(scrollable && LIST_TABLE_SCROLL_CLASS, "w-full min-w-0 max-w-full bg-card")}
      >
        <div className="overflow-hidden">
          <table
            data-slot="table"
            className={cn("w-full caption-bottom text-sm", className)}
          >
            <thead data-slot="table-header" className="[&_tr]:border-b w-full bg-muted">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr
                  key={headerGroup.id}
                  data-slot="table-row"
                  className="w-full border-b transition-colors hover:bg-muted/50"
                >
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      data-slot="table-head"
                      className="h-10 px-4 text-left align-middle font-medium whitespace-nowrap text-muted-foreground text-xs"
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          className="-ml-2 h-8"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <TableColumnSortIcon
                            active={Boolean(header.column.getIsSorted())}
                            order={header.column.getIsSorted() === "asc" ? "asc" : "desc"}
                          />
                        </Button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody data-slot="table-body" className="[&_tr:last-child]:border-0">
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    data-slot="table-row"
                    className="w-full border-b transition-colors hover:bg-muted/50"
                    data-state={row.getIsSelected() ? "selected" : undefined}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        data-slot="table-cell"
                        className="p-2 px-4 align-middle whitespace-nowrap text-sm"
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr data-slot="table-row" className="w-full border-b">
                  <td colSpan={columns.length} className="p-0">
                    <Empty className="min-h-24 border-0">
                      <EmptyHeader>
                        <EmptyTitle className="text-sm font-normal text-muted-foreground">
                          {emptyMessage}
                        </EmptyTitle>
                        <EmptyDescription className="sr-only">{emptyMessage}</EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </CardShell>
  );
}

export type { ColumnDef, SortingState };
