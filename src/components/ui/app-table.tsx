"use client";

import * as React from "react";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { ListTableColumnResizeHandle } from "@/components/ui/list-table-column-resize-handle";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import {
  useBrowseTableFill,
  useBrowseTableLayout,
  useBrowseTableSlotRef,
} from "@/components/ui/list-browse-table-layout";
import { ListTableLayoutContext } from "@/components/ui/list-table-layout-context";
import { computeBrowseTableBodyBox } from "@/lib/ui/list-browse-table-body-box";
import { cn } from "@/lib/utils";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEAD_STICKY_CLASS,
  LIST_TABLE_HEADER_BG_CLASS,
  LIST_TABLE_HEADER_SCROLL_CLASS,
  LIST_TABLE_HEADER_SCROLL_SLOT,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_SCROLL_CLASS,
  LIST_TABLE_SCROLL_FILL_CLASS,
  LIST_TABLE_SCROLL_GUTTER_CLASS,
  APP_TABLE_SHELL_SURFACE_CLASS,
} from "@/lib/ui/list-table-patterns";
import { CardShell } from "@/lib/ui/card-shell";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  collectHeaderLabels,
  extractAppTableEmptyMessage,
  mapAppTableChildrenToMobileRows,
  MobileBrowseCollectorContext,
  MobileBrowseCurrentRowContext,
  MobileBrowseSurface,
  MobileBrowseRowFlush,
  type MobileBrowseCollector,
  type MobileBrowseRowBucket,
} from "@/components/ui/mobile-browse-list";
import {
  Table,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow as UiTableRow,
} from "@/components/ui/table";

type AppTableMode = {
  splitHeader: boolean;
};

const AppTableModeContext = React.createContext<AppTableMode>({ splitHeader: false });

type AppTableProps = React.ComponentProps<"table"> & {
  shellClassName?: string;
  /** Standard: interner Scroll + sticky thead. `false` für kurze Tabellen in Dialogen. */
  scrollable?: boolean;
  /** Legacy — Browse nutzt `ListBrowseTableSlot` + automatischen Split-Header. */
  fillHeight?: boolean;
};

type PartitionedChildren = {
  colGroup: React.ReactNode;
  header: React.ReactNode;
  body: React.ReactNode;
};

function childUsesBrowseColGroup(children: React.ReactNode): boolean {
  return React.Children.toArray(children).some(
    (child) => React.isValidElement(child) && child.type === ListBrowseTableColGroup,
  );
}

function partitionTableChildren(children: React.ReactNode): PartitionedChildren {
  const parts: PartitionedChildren = { colGroup: null, header: null, body: null };

  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const type = child.type;
    if (type === ListBrowseTableColGroup) {
      parts.colGroup = child;
      return;
    }
    if (type === AppTableHeader || type === TableHeader) {
      parts.header = child;
      return;
    }
    if (type === AppTableBody) {
      parts.body = child;
    }
  });

  return parts;
}

function cloneColGroup(colGroup: React.ReactNode, key: string): React.ReactNode {
  if (!React.isValidElement(colGroup)) return null;
  return React.cloneElement(colGroup, { key });
}

function useBrowseTableBodyHeight(
  enabled: boolean,
  slotRef: React.RefObject<HTMLDivElement | null> | null,
  headerTableRef: React.RefObject<HTMLTableElement | null>,
  bodyTableRef: React.RefObject<HTMLTableElement | null>,
  bodyScrollRef: React.RefObject<HTMLDivElement | null>,
  contentKey: string,
  fillAvailable: boolean,
) {
  React.useLayoutEffect(() => {
    if (!enabled || !slotRef?.current || !bodyScrollRef.current) return;

    const slot = slotRef.current;
    const bodyScroll = bodyScrollRef.current;

    const update = () => {
      const box = computeBrowseTableBodyBox({
        slotHeight: slot.clientHeight,
        headerHeight: headerTableRef.current?.offsetHeight ?? 0,
        bodyContentHeight: bodyTableRef.current?.offsetHeight ?? 0,
        fillAvailable,
      });

      bodyScroll.style.maxHeight = box.maxHeight > 0 ? `${box.maxHeight}px` : "";
      bodyScroll.style.height = box.height === "auto" ? "auto" : `${box.height}px`;
      bodyScroll.style.overflowY = box.overflowY;
    };

    const ro = new ResizeObserver(update);
    ro.observe(slot);
    if (headerTableRef.current) ro.observe(headerTableRef.current);
    if (bodyTableRef.current) ro.observe(bodyTableRef.current);
    update();

    return () => ro.disconnect();
  }, [
    enabled,
    slotRef,
    headerTableRef,
    bodyTableRef,
    bodyScrollRef,
    contentKey,
    fillAvailable,
  ]);
}

/**
 * Breite der vertikalen Scrollbar des Körper-Scrollers — als `paddingRight` auf
 * die getrennte Kopfzeile gelegt, damit Kopf- und Körperinhalt exakt gleich
 * breit bleiben. Exportiert, weil dasselbe Split-Header-Layout auch außerhalb
 * von `AppTable` gebraucht wird (Portfolio-Timeline: Divs statt `<table>`).
 */
export function useVerticalScrollbarInset(
  enabled: boolean,
  bodyScrollRef: React.RefObject<HTMLDivElement | null>,
  contentKey: string,
): number {
  const [inset, setInset] = React.useState(0);

  React.useLayoutEffect(() => {
    if (!enabled) return;
    const el = bodyScrollRef.current;
    if (!el) return;

    const update = () => {
      setInset(Math.max(0, el.offsetWidth - el.clientWidth));
    };

    const ro = new ResizeObserver(update);
    ro.observe(el);
    update();

    return () => ro.disconnect();
  }, [enabled, bodyScrollRef, contentKey]);

  return inset;
}

/**
 * Hält die waagerechte Scrollposition von getrennter Kopfzeile und Körper
 * gleich. Exportiert aus demselben Grund wie `useVerticalScrollbarInset`.
 */
export function useSyncedHorizontalScroll(
  enabled: boolean,
  headerScrollRef: React.RefObject<HTMLDivElement | null>,
  bodyScrollRef: React.RefObject<HTMLDivElement | null>,
) {
  React.useEffect(() => {
    if (!enabled) return;
    const header = headerScrollRef.current;
    const body = bodyScrollRef.current;
    if (!header || !body) return;

    let syncing = false;
    const sync = (source: HTMLDivElement, target: HTMLDivElement) => {
      if (syncing) return;
      syncing = true;
      target.scrollLeft = source.scrollLeft;
      syncing = false;
    };

    const onHeaderScroll = () => sync(header, body);
    const onBodyScroll = () => sync(body, header);

    header.addEventListener("scroll", onHeaderScroll, { passive: true });
    body.addEventListener("scroll", onBodyScroll, { passive: true });

    return () => {
      header.removeEventListener("scroll", onHeaderScroll);
      body.removeEventListener("scroll", onBodyScroll);
    };
  }, [enabled, headerScrollRef, bodyScrollRef]);
}

/**
 * Listen-Tabelle: Card-Hülle + innerer Scroll.
 * In `ListBrowseTableSlot`: fester Kopf + scrollbarer Body, Höhe = min(Inhalt, Viewport).
 */
function AppTable({
  shellClassName,
  className,
  children,
  scrollable = true,
  fillHeight = false,
  style,
  ...props
}: AppTableProps) {
  const isMobile = useIsMobile();
  const browseLayout = useBrowseTableLayout() && scrollable;
  const slotRef = useBrowseTableSlotRef();
  const fillAvailable = useBrowseTableFill();

  const scrollRef = React.useRef<HTMLDivElement>(null);
  const headerScrollRef = React.useRef<HTMLDivElement>(null);
  const bodyScrollRef = React.useRef<HTMLDivElement>(null);
  const headerTableRef = React.useRef<HTMLTableElement>(null);
  const bodyTableRef = React.useRef<HTMLTableElement>(null);

  const [containerWidth, setContainerWidth] = React.useState(0);
  const [tableWidth, setTableWidthState] = React.useState(0);

  const hasBrowseColGroup = childUsesBrowseColGroup(children);
  const partitioned = browseLayout ? partitionTableChildren(children) : null;
  const bodyRowCount =
    partitioned?.body && React.isValidElement(partitioned.body)
      ? React.Children.count(
          (partitioned.body as React.ReactElement<{ children?: React.ReactNode }>).props
            .children,
        )
      : 0;
  const contentKey = `${bodyRowCount}-${tableWidth}-${containerWidth}`;

  /** Body-Breite (ohne vertikale Scrollbar) — Basis für colgroup und Header-Ausrichtung. */
  const widthMeasureRef = browseLayout ? bodyScrollRef : scrollRef;

  const verticalScrollbarInset = useVerticalScrollbarInset(
    browseLayout,
    bodyScrollRef,
    contentKey,
  );

  React.useEffect(() => {
    const el = widthMeasureRef.current;
    if (!el) return;

    const update = () => setContainerWidth(el.clientWidth);
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    update();

    return () => ro.disconnect();
  }, [widthMeasureRef]);

  const setTableWidth = React.useCallback((width: number) => {
    setTableWidthState((prev) => (prev === width ? prev : width));
  }, []);

  const layoutContext = React.useMemo(
    () => ({ containerWidth, setTableWidth }),
    [containerWidth, setTableWidth],
  );

  const needsHorizontalScroll =
    hasBrowseColGroup && tableWidth > 0 && containerWidth > 0 && tableWidth > containerWidth;

  const tableStyle: React.CSSProperties = hasBrowseColGroup
    ? needsHorizontalScroll
      ? { minWidth: tableWidth }
      : {}
    : { width: "100%", ...style };

  useBrowseTableBodyHeight(
    browseLayout,
    slotRef,
    headerTableRef,
    bodyTableRef,
    bodyScrollRef,
    contentKey,
    fillAvailable,
  );
  useSyncedHorizontalScroll(browseLayout, headerScrollRef, bodyScrollRef);

  if (isMobile) {
    const mobileMarkers = {
      EmptyRow: AppTableEmptyRow,
      Header: AppTableHeader,
      Body: AppTableBody,
      Head: AppTableHead,
      Cell: AppTableCell,
      TableHeader,
      TableHead,
      TableRow,
      TableCell,
    };
    const mappedFallback = mapAppTableChildrenToMobileRows(children, mobileMarkers);
    const emptyMessage =
      extractAppTableEmptyMessage(children, mobileMarkers) ?? "Keine Einträge";
    const collector: MobileBrowseCollector = {
      rows: [],
      headers: collectHeaderLabels(children, mobileMarkers),
    };

    return (
      <MobileBrowseCollectorContext.Provider value={collector}>
        <div hidden className="hidden" aria-hidden>
          {children}
        </div>
        <MobileBrowseCollectedSurface
          fallbackRows={mappedFallback}
          emptyMessage={emptyMessage}
          shellClassName={shellClassName}
        />
      </MobileBrowseCollectorContext.Provider>
    );
  }

  if (browseLayout && partitioned?.header && partitioned?.body) {
    const headerColGroup = partitioned.colGroup;
    const bodyColGroup = cloneColGroup(partitioned.colGroup, "browse-colgroup-body");

    return (
      <ListTableLayoutContext.Provider value={layoutContext}>
        <AppTableModeContext.Provider value={{ splitHeader: true }}>
          <div
            className={cn(
              "flex h-fit max-h-full w-full min-w-0 flex-col",
              APP_TABLE_SHELL_SURFACE_CLASS,
              shellClassName,
            )}
          >
            <div
              ref={headerScrollRef}
              data-slot={LIST_TABLE_HEADER_SCROLL_SLOT}
              className={cn(LIST_TABLE_HEADER_SCROLL_CLASS, LIST_TABLE_HEADER_BG_CLASS)}
              style={{ paddingRight: verticalScrollbarInset }}
            >
              <table
                ref={headerTableRef}
                data-slot="app-table-header-table"
                className={cn("w-full caption-bottom text-sm table-fixed", className)}
                style={tableStyle}
              >
                {headerColGroup}
                {partitioned.header}
              </table>
            </div>
            <div
              ref={bodyScrollRef}
              data-slot="app-table-scroll"
              className={cn(
                "min-h-0 overflow-x-auto overflow-y-hidden overscroll-contain rounded-none",
                LIST_TABLE_SCROLL_GUTTER_CLASS,
              )}
            >
              <table
                ref={bodyTableRef}
                data-slot="table"
                className={cn("w-full caption-bottom text-sm table-fixed", className)}
                style={tableStyle}
                {...props}
              >
                {bodyColGroup}
                {partitioned.body}
              </table>
            </div>
          </div>
        </AppTableModeContext.Provider>
      </ListTableLayoutContext.Provider>
    );
  }

  if (!scrollable) {
    return (
      <ListTableLayoutContext.Provider value={layoutContext}>
        <AppTableModeContext.Provider value={{ splitHeader: false }}>
          <div
            className={cn(
              "w-full min-w-0 overflow-hidden",
              APP_TABLE_SHELL_SURFACE_CLASS,
              shellClassName,
            )}
          >
            <table
              data-slot="table"
              className={cn("w-full caption-bottom text-sm table-fixed", className)}
              style={tableStyle}
              {...props}
            >
              {children}
            </table>
          </div>
        </AppTableModeContext.Provider>
      </ListTableLayoutContext.Provider>
    );
  }

  return (
    <ListTableLayoutContext.Provider value={layoutContext}>
      <AppTableModeContext.Provider value={{ splitHeader: false }}>
        <CardShell
          className={cn(
            "w-full min-w-0 gap-0 overflow-visible border-0 bg-transparent py-0 shadow-none ring-0",
            fillHeight && "flex min-h-0 flex-1 flex-col",
            shellClassName,
          )}
        >
          <div
            ref={scrollRef}
            data-slot="app-table-scroll"
            className={cn(
              fillHeight ? LIST_TABLE_SCROLL_FILL_CLASS : LIST_TABLE_SCROLL_CLASS,
              APP_TABLE_SHELL_SURFACE_CLASS,
              "w-full min-w-0 max-w-full",
            )}
          >
            <table
              data-slot="table"
              className={cn("w-full caption-bottom text-sm table-fixed", className)}
              style={tableStyle}
              {...props}
            >
              {children}
            </table>
          </div>
        </CardShell>
      </AppTableModeContext.Provider>
    </ListTableLayoutContext.Provider>
  );
}

function MobileBrowseCollectedSurface({
  fallbackRows,
  emptyMessage,
  shellClassName,
}: {
  fallbackRows: ReturnType<typeof mapAppTableChildrenToMobileRows>;
  emptyMessage: React.ReactNode;
  shellClassName?: string;
}): React.JSX.Element {
  const collector = React.useContext(MobileBrowseCollectorContext);
  const mobileRows =
    collector && collector.rows.length > 0 ? collector.rows : fallbackRows;

  return (
    <MobileBrowseSurface
      rows={mobileRows}
      emptyMessage={emptyMessage}
      className={cn(APP_TABLE_SHELL_SURFACE_CLASS, "p-2", shellClassName)}
    />
  );
}

function withStableChildKeys(children: React.ReactNode, prefix: string): React.ReactNode {
  return React.Children.map(children, (child, index) => {
    if (!React.isValidElement(child)) return child;
    return React.cloneElement(child, { key: child.key ?? `${prefix}-${index}` });
  });
}

function isTableRowType(type: unknown): boolean {
  return type === UiTableRow || type === TableRow;
}

type AppTableRowProps = React.ComponentProps<typeof UiTableRow> & {
  contextMenuActions?: import("@/lib/ui/list-table-row-actions").ListTableRowAction[];
};

function TableRow({ contextMenuActions, ...props }: AppTableRowProps) {
  const collector = React.useContext(MobileBrowseCollectorContext);
  if (!collector) {
    return <UiTableRow {...props} />;
  }

  const bucket: MobileBrowseRowBucket = {
    cells: [],
    className: typeof props.className === "string" ? props.className : undefined,
    onClick: props.onClick,
    id: typeof props.id === "string" ? props.id : undefined,
    contextMenuActions,
  };

  return (
    <MobileBrowseCurrentRowContext.Provider value={bucket}>
      {props.children}
      <MobileBrowseRowFlush bucket={bucket} />
    </MobileBrowseCurrentRowContext.Provider>
  );
}

function enhanceHeaderRow(row: React.ReactNode, index: number): React.ReactNode {
  if (!React.isValidElement(row) || !isTableRowType(row.type)) return row;
  const rowEl = row as React.ReactElement<React.ComponentProps<typeof UiTableRow>>;
  return (
    <UiTableRow {...rowEl.props} key={rowEl.key ?? `app-table-header-row-${index}`}>
      {withStableChildKeys(rowEl.props.children, "app-table-head")}
    </UiTableRow>
  );
}

function enhanceBodyRow(row: React.ReactNode, index: number): React.ReactNode {
  if (!React.isValidElement(row) || !isTableRowType(row.type)) return row;
  const rowEl = row as React.ReactElement<React.ComponentProps<typeof UiTableRow>>;
  return (
    <TableRow {...rowEl.props} key={rowEl.key ?? `app-table-body-row-${index}`}>
      {withStableChildKeys(rowEl.props.children, "app-table-cell")}
    </TableRow>
  );
}

function AppTableHeader({ className, children, ...props }: React.ComponentProps<typeof TableHeader>) {
  const { splitHeader } = React.useContext(AppTableModeContext);

  return (
    <TableHeader
      className={cn(
        LIST_TABLE_HEADER_BG_CLASS,
        !splitHeader && LIST_TABLE_HEADER_STICKY_CLASS,
        className,
      )}
      {...props}
    >
      {React.Children.map(children, enhanceHeaderRow)}
    </TableHeader>
  );
}

type AppTableHeadProps = React.ComponentProps<typeof TableHead> & {
  onResizeStart?: (event: React.PointerEvent<HTMLDivElement>) => void;
};

function AppTableHead({ className, onResizeStart, children, ...props }: AppTableHeadProps) {
  const { splitHeader } = React.useContext(AppTableModeContext);

  return (
    <TableHead
      className={cn(
        splitHeader
          ? cn(
              LIST_TABLE_HEADER_BG_CLASS,
              "h-10 align-middle shadow-[0_1px_0_0_var(--shell-border-subtle)]",
            )
          : LIST_TABLE_HEAD_STICKY_CLASS,
        "px-4",
        LIST_TABLE_HEAD_CLASS,
        onResizeStart && "relative min-w-0 overflow-visible",
        className,
      )}
      {...props}
    >
      {onResizeStart ? <div className="min-w-0 overflow-visible">{children}</div> : children}
      {onResizeStart ? <ListTableColumnResizeHandle onPointerDown={onResizeStart} /> : null}
    </TableHead>
  );
}

function AppTableCell({ className, children, ...props }: React.ComponentProps<typeof TableCell>) {
  const bucket = React.useContext(MobileBrowseCurrentRowContext);
  if (bucket) {
    const valueOverride = (props as { "data-mobile-browse-value"?: unknown })[
      "data-mobile-browse-value"
    ];
    bucket.cells.push({
      children,
      isActions:
        (props as { "data-mobile-browse-actions"?: unknown })["data-mobile-browse-actions"] !=
        null,
      ...(typeof valueOverride === "string" && valueOverride.trim()
        ? { textOverride: valueOverride.trim() }
        : {}),
    });
    return null;
  }

  // Fixed-Layout: überlanger Zellinhalt am Spaltenrand kappen statt in die Nachbarspalte
  // laufen zu lassen. Zellen mit Zeilenumbruch überschreiben `whitespace-nowrap` via className.
  return (
    <TableCell
      className={cn("overflow-hidden px-4 text-ellipsis", LIST_TABLE_CELL_CLASS, className)}
      {...props}
    >
      {children}
    </TableCell>
  );
}

function AppTableBody({ className, children, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    >
      {React.Children.map(children, enhanceBodyRow)}
    </tbody>
  );
}

type AppTableEmptyRowProps = {
  colSpan: number;
  children: React.ReactNode;
  className?: string;
};

function AppTableEmptyRow({ colSpan, children, className }: AppTableEmptyRowProps) {
  return (
    <UiTableRow>
      <TableCell colSpan={colSpan} className="p-0">
        {/* sticky left-0 + Viewport-Breite: Leermeldung bleibt im sichtbaren Bereich
            statt über die volle (horizontal scrollbare) Tabellenbreite zu zentrieren. */}
        <div className="sticky left-0 w-[min(100%,calc(100vw-2rem))]">
          <Empty className={cn("min-h-24 border-0", className)}>
            <EmptyHeader>
              <EmptyTitle className="text-sm font-normal text-muted-foreground">{children}</EmptyTitle>
              <EmptyDescription className="sr-only">{children}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      </TableCell>
    </UiTableRow>
  );
}

// tbody alias used in browse clients
const TableBody = AppTableBody;

export { AppTableContextRow } from "@/components/ui/list-table-row-context-menu";

export {
  AppTable,
  AppTableBody,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  Table,
  AppTableBody as TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
};
