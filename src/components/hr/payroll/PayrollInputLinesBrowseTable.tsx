"use client";

import { useMemo } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableContextRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import {
  PAYROLL_INPUT_LINE_COL_MIN_WIDTHS,
  PAYROLL_INPUT_LINE_COL_WIDTHS,
  PAYROLL_LIST_TABLE_CLASS,
} from "@/lib/hr/payroll-ui-patterns";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";

export type PayrollInputLineRow = {
  id: string;
  line_type: string;
  code: string;
  quantity: number | null;
  unit: string | null;
  amount: number | null;
  notes: string | null;
};

type Props = {
  lines: PayrollInputLineRow[];
  emptyMessage: string;
  displayCurrencyCode: string;
  canEdit: boolean;
  onDelete: (lineId: string) => void;
  codeLabel?: (code: string) => string;
  unitLabel?: (unit: string) => string;
};

type ColId = keyof typeof PAYROLL_INPUT_LINE_COL_WIDTHS;

export function PayrollInputLinesBrowseTable({
  lines,
  emptyMessage,
  displayCurrencyCode,
  canEdit,
  onDelete,
  codeLabel,
  unitLabel,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const base = "dashboard.personnel.hrCore.payroll";

  const widths = useMemo(() => {
    if (canEdit) return PAYROLL_INPUT_LINE_COL_WIDTHS;
    const { actions: _a, ...rest } = PAYROLL_INPUT_LINE_COL_WIDTHS;
    return rest;
  }, [canEdit]);

  const minWidths = useMemo(() => {
    if (canEdit) return PAYROLL_INPUT_LINE_COL_MIN_WIDTHS;
    const { actions: _a, ...rest } = PAYROLL_INPUT_LINE_COL_MIN_WIDTHS;
    return rest;
  }, [canEdit]);

  const layout = useListBrowseTableResize(
    "easy-erp:payroll-input-lines",
    widths as Record<ColId, number>,
    minWidths as Partial<Record<ColId, number>>,
  );
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  return (
    <AppTable className={PAYROLL_LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("type")}>{t(`${base}.table.type`)}</AppTableHead>
          <AppTableHead onResizeStart={resize("code")}>{t(`${base}.table.code`)}</AppTableHead>
          <AppTableHead onResizeStart={resize("quantity")} className="text-right">
            {t(`${base}.table.quantity`)}
          </AppTableHead>
          <AppTableHead onResizeStart={resize("unit")}>{t(`${base}.table.unit`)}</AppTableHead>
          <AppTableHead onResizeStart={resize("amount")} className="text-right">
            {t(`${base}.table.amount`)}
          </AppTableHead>
          <AppTableHead onResizeStart={resize("note")}>{t(`${base}.table.note`)}</AppTableHead>
          {canEdit ? (
            <AppTableHead onResizeStart={resize("actions")}>{t("common.actions")}</AppTableHead>
          ) : null}
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {lines.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          lines.map((l) => {
            const rowActions: ListTableRowAction[] = canEdit
              ? [
                  {
                    id: "delete",
                    label: t(`${base}.table.delete`),
                    icon: <Trash2 className="size-4" aria-hidden />,
                    onSelect: () => onDelete(l.id),
                    variant: "destructive",
                  },
                ]
              : [];

            return (
            <AppTableContextRow key={l.id} contextMenuActions={rowActions}>
              <AppTableCell>
                <Badge variant="secondary" className="text-[0.65rem]">
                  {t(`${base}.lineTypeLabels.${l.line_type}`) || l.line_type}
                </Badge>
              </AppTableCell>
              <AppTableCell className="text-xs">{codeLabel ? codeLabel(l.code) : l.code}</AppTableCell>
              <AppTableCell className="text-right text-xs tabular-nums">
                {l.quantity ?? "—"}
              </AppTableCell>
              <AppTableCell className="text-xs text-muted-foreground">
                {(l.unit && unitLabel ? unitLabel(l.unit) : l.unit) || "—"}
              </AppTableCell>
              <AppTableCell className="text-right text-xs font-medium tabular-nums">
                {l.amount != null
                  ? fmt.currency(Math.round(l.amount * 100), displayCurrencyCode)
                  : "—"}
              </AppTableCell>
              <AppTableCell className="truncate text-xs text-muted-foreground" title={l.notes || undefined}>
                {l.notes || "—"}
              </AppTableCell>
              {canEdit ? (
                <AppTableCell>
                  <Button type="button" className={buttonClasses({ variant: "ghost", size: "xs" })}
                    onClick={() => onDelete(l.id)}
                  >
                    {t(`${base}.table.delete`)}
                  </Button>
                </AppTableCell>
              ) : null}
            </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}
