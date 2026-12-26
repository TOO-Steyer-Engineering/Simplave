export const ECF_BROWSE_COL_WIDTHS = {
  section: 220,
  tier: 200,
  metric: 200,
  amount: 140,
  count: 96,
  drill: 180,
} as const;

export const ECF_BROWSE_COL_MIN_WIDTHS = {
  section: 140,
  tier: 120,
  metric: 120,
  amount: 100,
  count: 72,
  drill: 120,
} as const;

/** Tabellen-Stil: Referenz `FinanceOffersClient` / `FINANCE_DOCUMENT_LIST_TABLE_CLASS`. */
export { LIST_TABLE_CLASS as ECF_BROWSE_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

/** Referenz: `FinanceBudgetVsActualClient` / `FinanceActualFamiliesComparisonClient`. */
export const ECF_BROWSE_AMOUNT_CELL_CLASS = "max-w-0 overflow-hidden text-right align-middle";
export const ECF_BROWSE_COUNT_CELL_CLASS = "max-w-0 overflow-hidden text-center align-middle";
/** Volle Zellbreite + rechts — verhindert Versatz zwischen Zeilen (inline vs. Block). */
export const ECF_BROWSE_AMOUNT_VALUE_CLASS =
  "block w-full min-w-0 truncate text-right tabular-nums";
export const ECF_BROWSE_COUNT_VALUE_CLASS = "min-w-0 truncate tabular-nums";
export const ECF_BROWSE_EXPENSE_AMOUNT_CLASS = "text-[var(--status-bad-fg)]";

/** Einheitlicher Platzhalter für leere Beträge (Em-Dash, nicht En-Dash). */
export const ECF_EMPTY_AMOUNT_LABEL = "—";

/** Gruppierte Stufen-Zelle (zentriert, rowSpan, Zeilenumbruch). */
export const ECF_BROWSE_TIER_CELL_CLASS =
  "max-w-0 align-middle text-center whitespace-normal break-words leading-snug";

/** Stufen-Beschriftung — erklärender Seitentext (i18n), kein ERP-Status-Badge. */
export const ECF_BROWSE_TIER_VALUE_CLASS =
  "block max-w-full whitespace-normal break-words leading-snug text-sm text-foreground";

/** Hover nur auf Zellen ohne rowSpan — gruppierte Bereichsspalte bleibt neutral. */
export const ECF_BROWSE_TABLE_ROW_CLASS =
  "group/ecf hover:!bg-transparent [&>td]:transition-colors [&>td:not([rowspan])]:group-hover/ecf:bg-muted/50 [&>td[rowspan]]:bg-card [&>td[rowspan]]:group-hover/ecf:bg-card";

export type ExpectedCashFlowsBrowseColumnId = keyof typeof ECF_BROWSE_COL_WIDTHS;
