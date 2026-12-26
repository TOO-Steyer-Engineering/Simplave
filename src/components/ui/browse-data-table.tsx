"use client";

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnSizingState,
  type VisibilityState,
} from "@tanstack/react-table";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { ListTableColumnResizeHandle } from "@/components/ui/list-table-column-resize-handle";
import {
  extractBrowseNodeText,
  mapTanStackVisibleCellsToMobileRow,
  MobileBrowseSurface,
} from "@/components/ui/mobile-browse-list";
import { useIsMobile } from "@/hooks/use-mobile";
import { CardShell } from "@/lib/ui/card-shell";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEAD_STICKY_CLASS,
  LIST_TABLE_HEADER_BG_CLASS,
  LIST_TABLE_SCROLL_CLASS,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

type BrowseDataTableProps<TData, TValue> = {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  className?: string;
  shellClassName?: string;
  scrollable?: boolean;
  emptyMessage?: React.ReactNode;
  columnSizing?: ColumnSizingState;
  onColumnSizingChange?: (state: ColumnSizingState) => void;
  columnVisibility?: VisibilityState;
  onColumnVisibilityChange?: (state: VisibilityState) => void;
  enableColumnResizing?: boolean;
};

/**
 * shadcn Data-Table-Pattern für ERP-Listen: TanStack Table + Card-Hülle + sticky thead.
 * Spaltenbreiten via TanStack columnSizing (Resize-Handle am Header).
 */
export function BrowseDataTable<TData, TValue>({
  columns,
  data,
  className,
  shellClassName,
  scrollable = true,
  emptyMessage = "Keine Einträge.",
  columnSizing,
  onColumnSizingChange,
  columnVisibility,
  onColumnVisibilityChange,
  enableColumnResizing = false,
}: BrowseDataTableProps<TData, TValue>) {
  const isMobile = useIsMobile();
  const table = useReactTable({
    data,
    columns,
    state: {
      columnSizing: columnSizing ?? {},
      columnVisibility: columnVisibility ?? {},
    },
    onColumnSizingChange: onColumnSizingChange
      ? (updater) => {
          const next =
            typeof updater === "function" ? updater(columnSizing ?? {}) : updater;
          onColumnSizingChange(next);
        }
      : undefined,
    onColumnVisibilityChange: onColumnVisibilityChange
      ? (updater) => {
          const next =
            typeof updater === "function" ? updater(columnVisibility ?? {}) : updater;
          onColumnVisibilityChange(next);
        }
      : undefined,
    columnResizeMode: "onChange",
    enableColumnResizing,
    getCoreRowModel: getCoreRowModel(),
  });

  const tableWidth = table.getTotalSize();
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = React.useState(0);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setContainerWidth(el.clientWidth);
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    update();
    return () => ro.disconnect();
  }, []);

  const needsHorizontalScroll =
    enableColumnResizing && tableWidth > 0 && containerWidth > 0 && tableWidth > containerWidth;

  if (isMobile) {
    const headerGroup = table.getHeaderGroups()[0];
    const headers =
      headerGroup?.headers.map((header) =>
        header.isPlaceholder
          ? ""
          : extractBrowseNodeText(
              flexRender(header.column.columnDef.header, header.getContext()),
            ).trim(),
      ) ?? [];

    const mobileRows = table.getRowModel().rows.map((row) => {
      const cellTexts = row.getVisibleCells().map((cell) =>
        extractBrowseNodeText(
          flexRender(cell.column.columnDef.cell, cell.getContext()),
        ).trim(),
      );
      return mapTanStackVisibleCellsToMobileRow({
        id: row.id,
        headers,
        cellTexts,
      });
    });

    return (
      <CardShell
        className={cn(
          "w-full min-w-0 gap-0 overflow-visible border-0 bg-transparent p-2 py-0 shadow-none ring-0",
          shellClassName,
        )}
      >
        <MobileBrowseSurface rows={mobileRows} emptyMessage={emptyMessage} />
      </CardShell>
    );
  }

  return (
    <CardShell className={cn("w-full min-w-0 gap-0 overflow-visible border-0 bg-transparent py-0 shadow-none ring-0", shellClassName)}>
      <div
        ref={scrollRef}
        data-slot="browse-data-table-scroll"
        className={cn(
          scrollable && LIST_TABLE_SCROLL_CLASS,
          scrollable && "rounded-xl bg-card ring-1 ring-foreground/10",
          "w-full min-w-0 max-w-full",
        )}
      >
        <div className="overflow-hidden">
          <table
            data-slot="table"
            className={cn("w-full caption-bottom text-sm table-fixed", className)}
            style={needsHorizontalScroll ? { minWidth: tableWidth } : undefined}
          >
            <thead
              data-slot="table-header"
              className={cn("[&_tr]:border-b w-full", LIST_TABLE_HEADER_BG_CLASS)}
            >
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
                      className={cn(
                        LIST_TABLE_HEAD_STICKY_CLASS,
                        "relative px-4 text-left align-middle font-medium whitespace-nowrap text-foreground",
                        LIST_TABLE_HEAD_CLASS,
                        header.column.getCanResize() && "overflow-visible",
                      )}
                      style={{ width: header.getSize() }}
                    >
                      <div className="min-w-0 truncate">
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </div>
                      {header.column.getCanResize() ? (
                        <ListTableColumnResizeHandle
                          onPointerDown={(event) => {
                            const handler = header.getResizeHandler();
                            handler(event);
                          }}
                        />
                      ) : null}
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
                        className={cn(
                          "p-2 align-middle whitespace-nowrap px-4",
                          LIST_TABLE_CELL_CLASS,
                        )}
                        style={{ width: cell.column.getSize() }}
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
