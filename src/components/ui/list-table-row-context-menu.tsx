"use client";

import * as React from "react";

import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { TableRow } from "@/components/ui/app-table";
import { MobileBrowseCollectorContext } from "@/components/ui/mobile-browse-list";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { cn } from "@/lib/utils";

type AppTableContextRowProps = React.ComponentProps<typeof TableRow> & {
  /** Rechtsklick-Aktionen — spiegeln die Zeilenaktionen (Öffnen, Bearbeiten, …). */
  contextMenuActions?: ListTableRowAction[];
};

/**
 * Tabellenzeile mit optionalem Rechtsklick-Menü.
 * Ohne `contextMenuActions` verhält sich die Zeile wie `TableRow`.
 */
export function AppTableContextRow({
  contextMenuActions,
  children,
  className,
  ...rowProps
}: AppTableContextRowProps) {
  const collector = React.useContext(MobileBrowseCollectorContext);
  if (collector) {
    return (
      <TableRow
        className={cn("select-text", className)}
        {...rowProps}
        contextMenuActions={contextMenuActions}
      >
        {children}
      </TableRow>
    );
  }

  return (
    <AppContextMenuSurface
      actions={contextMenuActions}
      render={<TableRow className={cn("select-text", className)} {...rowProps} />}
    >
      {children}
    </AppContextMenuSurface>
  );
}
