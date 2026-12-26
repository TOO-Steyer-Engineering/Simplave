"use client";

import * as React from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import {
  pickBrowseStatusColumnIndex,
  pickMobileBrowseMetaIndexes,
  pickMobileBrowseTitleIndex,
} from "@/lib/ui/mobile-browse-columns";
import { SwipeRevealRow } from "@/components/ui/swipe-reveal-row";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { useAreaCreateContextMenuActions } from "@/hooks/use-area-create-context-menu-actions";
import {
  mergeRowAndCreateMenuActions,
} from "@/lib/ui/area-create-context-menu-actions";
import {
  visibleContextMenuActions,
  type AppContextMenuAction,
} from "@/lib/ui/app-context-menu-actions";

export type MobileBrowseRow = {
  id: string;
  title: string;
  meta: Array<{ label: string; value: string }>;
  tone?: "danger" | "muted";
  /** Kurzer Status neben dem Titel, z. B. „Geteilt“. */
  badge?: string;
  /** Fehlt oder undefined → Karte ist nicht interaktiv (kein Button/Hover). */
  onOpen?: () => void;
  /** Primäres Zeilenziel (Listen-Link). Hat Vorrang vor onOpen für die Karte. */
  href?: string;
  actions?: MobileBrowseAction[];
  /** Rechtsklick / Klick-und-Halten — unabhängig von sichtbaren Aktionsknöpfen. */
  contextMenuActions?: AppContextMenuAction[];
};

export type MobileBrowseAction = {
  id: string;
  label: string;
  href?: string;
  download?: boolean;
  destructive?: boolean;
  /** Nur aria-label, kein sichtbarer Text — Icon rechts in der Meta-Zeile. */
  iconOnly?: boolean;
  onSelect?: () => void;
};

function partitionBrowseActions(actions: MobileBrowseAction[] | undefined) {
  const all = actions ?? [];
  return {
    iconActions: all.filter((action) => action.iconOnly),
    textActions: all.filter((action) => !action.iconOnly),
  };
}

function MobileBrowseTitle({ row }: { row: MobileBrowseRow }): React.JSX.Element {
  return (
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
      <span className="whitespace-normal break-words text-sm font-medium leading-snug text-foreground">
        {row.title || "—"}
      </span>
      {row.badge ? (
        <span className="inline-flex shrink-0 items-center border border-[var(--color-divider,var(--shell-border-subtle))] px-1.5 py-px text-[11px] font-medium leading-snug text-muted-foreground">
          {row.badge}
        </span>
      ) : null}
    </span>
  );
}

function MobileBrowseMeta({ row }: { row: MobileBrowseRow }): React.JSX.Element | null {
  if (row.meta.length === 0) return null;
  return (
    <div className="grid min-w-0 gap-0.5 text-xs leading-snug text-muted-foreground">
      {row.meta.map((item, index) => (
        <span
          key={`${item.value}-${index}`}
          className="min-w-0 whitespace-normal break-words font-normal text-foreground/80"
        >
          {item.value}
        </span>
      ))}
    </div>
  );
}

const MOBILE_BROWSE_ICON_ACTION_CLASS =
  "inline-flex size-8 min-h-8 min-w-8 shrink-0 items-center justify-center rounded-[5px] border border-[var(--color-divider,var(--shell-border-subtle))] bg-transparent";

function MobileBrowseIconActions({ actions }: { actions: MobileBrowseAction[] }): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-1" data-mobile-browse-icon-actions="">
      {actions.map((action) => {
        const className = cn(
          MOBILE_BROWSE_ICON_ACTION_CLASS,
          action.destructive && "border-destructive/40 text-destructive",
        );
        if (action.href) {
          return (
            <a
              key={action.id}
              href={action.href}
              download={action.download ? true : undefined}
              aria-label={action.label}
              className={className}
            >
              {action.destructive ? <Trash2 className="size-4" aria-hidden /> : null}
            </a>
          );
        }
        return (
          <button
            key={action.id}
            type="button"
            aria-label={action.label}
            className={className}
            onClick={(event) => {
              event.stopPropagation();
              action.onSelect?.();
            }}
          >
            {action.destructive ? <Trash2 className="size-4" aria-hidden /> : null}
          </button>
        );
      })}
    </div>
  );
}

const MOBILE_BROWSE_OPEN_BUTTON_CLASS =
  "min-w-0 flex-1 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--color-text)_6%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-brand-primary)]";

function MobileBrowseCardContent({
  row,
  onOpen,
  href,
}: {
  row: MobileBrowseRow;
  onOpen?: () => void;
  href?: string;
}): React.JSX.Element {
  const { iconActions, textActions } = partitionBrowseActions(row.actions);
  const openHandler = onOpen;
  const alignIconsWithMeta = row.meta.length > 0 && iconActions.length > 0;
  const openClass = cn(MOBILE_BROWSE_OPEN_BUTTON_CLASS, "flex flex-col gap-0.5");

  const mainBlock = (
    <div
      className={cn(
        "flex min-w-0 gap-2",
        alignIconsWithMeta ? "items-end" : "items-start",
      )}
    >
      {href ? (
        <Link href={href} className={openClass}>
          <MobileBrowseTitle row={row} />
          <MobileBrowseMeta row={row} />
        </Link>
      ) : openHandler ? (
        <button
          type="button"
          onClick={openHandler}
          className={openClass}
        >
          <MobileBrowseTitle row={row} />
          <MobileBrowseMeta row={row} />
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <MobileBrowseTitle row={row} />
          <MobileBrowseMeta row={row} />
        </div>
      )}
      {iconActions.length > 0 ? <MobileBrowseIconActions actions={iconActions} /> : null}
    </div>
  );

  return (
    <>
      {mainBlock}
      {textActions.length > 0 ? <MobileBrowseActions actions={textActions} /> : null}
    </>
  );
}

const MOBILE_BROWSE_ACTION_CLASS =
  "inline-flex h-8 min-h-8 items-center rounded-[5px] border border-[var(--color-divider,var(--shell-border-subtle))] bg-transparent px-2.5 text-xs font-medium text-foreground";

const SWIPE_ACTION_CLASS =
  "flex h-full w-full items-center justify-center px-2 text-center text-[11.5px] font-semibold";

function MobileBrowseActions({ actions }: { actions: MobileBrowseAction[] }): React.JSX.Element {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5" data-mobile-browse-action-row>
      {actions.map((action) => {
        const className = cn(
          MOBILE_BROWSE_ACTION_CLASS,
          action.destructive && "border-destructive/40 text-destructive",
        );
        if (action.href) {
          return (
            <a
              key={action.id}
              href={action.href}
              download={action.download ? true : undefined}
              className={className}
            >
              {action.label}
            </a>
          );
        }
        return (
          <button
            key={action.id}
            type="button"
            className={className}
            onClick={(event) => {
              event.stopPropagation();
              action.onSelect?.();
            }}
          >
            {action.label}
          </button>
        );
      })}
    </div>
  );
}

export type MobileBrowseCollectedCell = {
  children: React.ReactNode;
  isActions: boolean;
  /** Überschreibt den extrahierten Zelltext auf der Handy-Karte. */
  textOverride?: string;
};

export type MobileBrowseRowBucket = {
  cells: MobileBrowseCollectedCell[];
  className?: string;
  onClick?: unknown;
  id?: string;
  contextMenuActions?: AppContextMenuAction[];
};

export type MobileBrowseCollector = {
  rows: MobileBrowseRow[];
  headers: string[];
};

export const MobileBrowseCollectorContext = React.createContext<MobileBrowseCollector | null>(null);
export const MobileBrowseCurrentRowContext = React.createContext<MobileBrowseRowBucket | null>(null);

export function MobileBrowseRowFlush({
  bucket,
}: {
  bucket: MobileBrowseRowBucket;
}): React.JSX.Element | null {
  const collector = React.useContext(MobileBrowseCollectorContext);
  if (!collector || bucket.cells.length === 0) return null;
  collector.rows.push(
    mobileRowFromCollectedBucket(bucket, collector.headers, collector.rows.length),
  );
  return null;
}

function mobileRowFromCollectedBucket(
  bucket: MobileBrowseRowBucket,
  headers: string[],
  rowIndex: number,
): MobileBrowseRow {
  const actionCells = bucket.cells.filter((cell) => cell.isActions);
  const dataCells = bucket.cells.filter((cell) => !cell.isActions);
  const cellTexts = dataCells.map((cell) => ({
    text: (cell.textOverride ?? extractBrowseNodeText(cell.children)).trim(),
  }));
  const primaryIndex = dataCells.findIndex((cell) => nodeContainsPrimaryLink(cell.children));
  const titleIndex =
    primaryIndex >= 0 ? primaryIndex : pickMobileBrowseTitleIndex(cellTexts);
  const dataCellNodes = dataCells.map((cell) => cell.children);
  const { badge, badgeCellIndex } = resolveRowBrowseBadge({
    cellTexts,
    cellNodes: dataCellNodes,
    headerForCell: (cellIndex) => headers[cellIndex]?.trim() ?? "",
  });
  const metaIndexes = pickMobileBrowseMetaIndexes(cellTexts, titleIndex, [badgeCellIndex]);
  const title = titleIndex >= 0 ? cellTexts[titleIndex]!.text : cellTexts[0]?.text ?? "";
  const rowOnClick =
    typeof bucket.onClick === "function"
      ? () => (bucket.onClick as (event?: unknown) => void)()
      : undefined;
  const cellOnClick = findFirstOnClick(dataCellNodes);
  const onOpen = resolveMobileBrowseOnOpen(
    rowOnClick,
    cellOnClick,
    bucket.contextMenuActions,
  );
  const actions = actionCells.flatMap((cell) => extractBrowseActions(cell.children));
  const id = (typeof bucket.id === "string" && bucket.id) || `row-${rowIndex}`;

  return {
    id,
    title,
    meta: metaIndexes.map((index) => ({
      label: headers[index]?.trim() ?? "",
      value: cellTexts[index]!.text,
    })),
    tone: resolveTone(bucket.className),
    ...(badge ? { badge } : {}),
    ...(onOpen ? { onOpen } : {}),
    ...browseHrefFields(dataCellNodes),
    ...(actions.length > 0 ? { actions } : {}),
    ...(bucket.contextMenuActions?.length
      ? { contextMenuActions: bucket.contextMenuActions }
      : {}),
  };
}

function swipePanels(actions: MobileBrowseAction[] | undefined) {
  const labeled = actions?.filter((action) => !action.iconOnly) ?? [];
  if (labeled.length === 0) return { left: undefined, right: undefined };
  const ok = labeled.find((action) => !action.destructive) ?? labeled[0];
  const bad = labeled.find((action) => action.destructive);
  return {
    left: ok ? (
      <button type="button" className={SWIPE_ACTION_CLASS} onClick={() => ok.onSelect?.()}>
        {ok.label}
      </button>
    ) : undefined,
    right: bad ? (
      <button type="button" className={SWIPE_ACTION_CLASS} onClick={() => bad.onSelect?.()}>
        {bad.label}
      </button>
    ) : undefined,
  };
}

const MOBILE_BROWSE_VIEW_OPEN_IDS = new Set(["open-view", "view", "details"]);

function pickMobileBrowseContextOpen(
  actions: AppContextMenuAction[] | undefined,
): (() => void) | undefined {
  const visible = visibleContextMenuActions(actions).filter(
    (action) =>
      typeof action.onSelect === "function" &&
      action.variant !== "destructive" &&
      !action.disabled,
  );
  const preferred =
    visible.find((action) => MOBILE_BROWSE_VIEW_OPEN_IDS.has(action.id)) ??
    visible.find((action) => action.id === "open") ??
    visible.find((action) => action.id === "open-page");
  return preferred?.onSelect;
}

function resolveMobileBrowseOnOpen(
  rowOnClick: (() => void) | undefined,
  cellOnClick: (() => void) | undefined,
  contextMenuActions: AppContextMenuAction[] | undefined,
): (() => void) | undefined {
  return rowOnClick ?? cellOnClick ?? pickMobileBrowseContextOpen(contextMenuActions);
}

function browseActionsToMenuActions(actions: MobileBrowseAction[] | undefined): AppContextMenuAction[] {
  return (actions ?? [])
    .filter((action) => action.onSelect || action.href)
    .map((action) => ({
      id: action.id,
      label: action.label,
      variant: action.destructive ? "destructive" : undefined,
      onSelect: action.href
        ? () => {
            if (action.download) {
              const link = document.createElement("a");
              link.href = action.href!;
              link.download = "";
              link.click();
              return;
            }
            window.location.assign(action.href!);
          }
        : action.onSelect,
    }));
}

export function MobileBrowseList({
  rows,
  createActions,
}: {
  rows: MobileBrowseRow[];
  createActions?: AppContextMenuAction[];
}): React.JSX.Element {
  const areaCreateActions = useAreaCreateContextMenuActions();
  const surfaceCreate = createActions ?? areaCreateActions;

  return (
    <ul className="m-0 flex list-none flex-col gap-0 p-0" role="list">
      {rows.map((row) => {
        const panels = swipePanels(row.actions);
        const { textActions } = partitionBrowseActions(row.actions);
        const canOpen = Boolean(row.href || row.onOpen);
        const interactiveCard =
          canOpen && textActions.length === 0 && !row.actions?.some((action) => action.iconOnly);
        const cardClass = cn(
          "flex w-full min-w-0 flex-col gap-0.5 rounded-none border-x-0 border-t-0 border-b border-[var(--color-divider,var(--shell-border-subtle))] bg-transparent px-2.5 py-2 text-left",
          interactiveCard &&
            "transition-colors hover:bg-[color-mix(in_srgb,var(--color-text)_6%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-brand-primary)]",
          row.tone === "danger" && "bg-[var(--row-alert-bg)]",
          row.tone === "muted" && "opacity-70",
        );

        const cardRender = interactiveCard && row.onOpen ? (
          <button type="button" data-simplave-list-card="" onClick={row.onOpen} className={cardClass} />
        ) : row.href && interactiveCard ? (
          <Link href={row.href} data-simplave-list-card="" className={cardClass} />
        ) : (
          <div data-simplave-list-card="" className={cardClass} />
        );

        const rowMenu = row.contextMenuActions?.length
          ? row.contextMenuActions
          : browseActionsToMenuActions(row.actions);
        const menuActions = mergeRowAndCreateMenuActions(rowMenu, surfaceCreate);

        return (
          <li key={row.id} className="min-w-0">
            <SwipeRevealRow left={panels.left} right={panels.right}>
              <AppContextMenuSurface actions={menuActions} render={cardRender}>
                <MobileBrowseCardContent
                  row={row}
                  onOpen={interactiveCard ? undefined : row.onOpen}
                  href={interactiveCard || row.onOpen ? undefined : row.href}
                />
              </AppContextMenuSurface>
            </SwipeRevealRow>
          </li>
        );
      })}
    </ul>
  );
}

export function MobileBrowseSurface({
  rows,
  emptyMessage,
  className,
}: {
  rows: MobileBrowseRow[];
  emptyMessage: React.ReactNode;
  className?: string;
}): React.JSX.Element {
  const createActions = useAreaCreateContextMenuActions();
  const empty = (
    <Empty className="min-h-24 border-0">
      <EmptyHeader>
        <EmptyTitle className="text-sm font-normal text-muted-foreground">
          {emptyMessage}
        </EmptyTitle>
        <EmptyDescription className="sr-only">{emptyMessage}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );

  if (rows.length === 0) {
    return (
      <AppContextMenuSurface
        actions={createActions}
        render={<div className={cn("w-full min-w-0", className)} />}
      >
        {empty}
      </AppContextMenuSurface>
    );
  }

  return (
    <div className={cn("w-full min-w-0", className)}>
      <MobileBrowseList rows={rows} createActions={createActions} />
    </div>
  );
}

type MapTypeMarkers = {
  EmptyRow: React.ElementType;
  Header: React.ElementType;
  Body: React.ElementType;
  Head: React.ElementType;
  Cell: React.ElementType;
  /** Fallback-Typen aus `@/components/ui/table`. */
  TableHeader?: React.ElementType;
  TableHead?: React.ElementType;
  TableRow?: React.ElementType;
  TableCell?: React.ElementType;
};

function nodeContainsPrimaryLink(node: React.ReactNode): boolean {
  if (node == null || typeof node === "boolean") return false;
  if (Array.isArray(node)) return node.some(nodeContainsPrimaryLink);
  if (!React.isValidElement(node)) return false;
  const props = node.props as {
    "data-list-primary-link"?: unknown;
    href?: unknown;
    children?: React.ReactNode;
  };
  if (props["data-list-primary-link"] != null) return true;
  if (typeof props.href === "string" && isBrowseHref(props.href)) return true;
  return nodeContainsPrimaryLink(props.children);
}

function isBrowseHref(href: string): boolean {
  const value = href.trim();
  return value.length > 0 && value !== "#";
}

function findFirstBrowseHref(node: React.ReactNode): string | undefined {
  if (node == null || typeof node === "boolean") return undefined;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findFirstBrowseHref(child);
      if (found) return found;
    }
    return undefined;
  }
  if (!React.isValidElement(node)) return undefined;
  const props = node.props as {
    href?: unknown;
    children?: React.ReactNode;
    render?: React.ReactNode;
  };
  if (typeof props.href === "string" && isBrowseHref(props.href)) return props.href.trim();
  return findFirstBrowseHref(props.render) ?? findFirstBrowseHref(props.children);
}

function browseHrefFields(cellNodes: React.ReactNode): { href?: string } {
  const href = findFirstBrowseHref(cellNodes);
  return href ? { href } : {};
}

function pickTitleIndexFromCells(
  cells: React.ReactElement[],
  cellTexts: Array<{ text: string }>,
): number {
  const primaryIndex = cells.findIndex((cell) =>
    nodeContainsPrimaryLink((cell.props as { children?: React.ReactNode }).children),
  );
  if (primaryIndex >= 0) return primaryIndex;
  return pickMobileBrowseTitleIndex(cellTexts);
}

function isElementOfType(node: React.ReactNode, types: Array<React.ElementType | undefined>): boolean {
  if (!React.isValidElement(node)) return false;
  return types.some((type) => type != null && node.type === type);
}

function flattenChildren(children: React.ReactNode): React.ReactElement[] {
  const out: React.ReactElement[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      out.push(...flattenChildren((child.props as { children?: React.ReactNode }).children));
      return;
    }
    out.push(child);
  });
  return out;
}

/** Text aus React-Knoten ziehen — sichtbarer Inhalt, keine Icon-aria-labels. */
export function extractBrowseNodeText(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) {
    return node
      .map(extractBrowseNodeText)
      .map((part) => part.trim())
      .filter(Boolean)
      .join(" ");
  }
  if (!React.isValidElement(node)) return "";

  const props = node.props as Record<string, unknown>;
  const className = typeof props.className === "string" ? props.className : "";

  if (props.src != null && (props.alt === "" || props.alt == null)) {
    return "";
  }

  if (className.includes("rounded-full")) {
    const inner = extractBrowseNodeText(props.children as React.ReactNode).replace(/\s+/g, "");
    if (inner.length <= 3) return "";
  }

  const childText = extractBrowseNodeText(props.children as React.ReactNode).trim();
  if (childText) return childText;

  const browseTitle = props["data-mobile-browse-title"];
  if (typeof browseTitle === "string" && browseTitle.trim()) return browseTitle.trim();

  const entry = props.entry;
  if (entry && typeof entry === "object") {
    const name = (entry as { name?: unknown }).name;
    if (typeof name === "string" && name.trim()) return name.trim();
    const title = (entry as { title?: unknown }).title;
    if (typeof title === "string" && title.trim()) return title.trim();
  }

  const hasElementChildren = React.Children.toArray(props.children as React.ReactNode).some(
    (child) => React.isValidElement(child),
  );
  if (hasElementChildren) return "";

  if (typeof props.title === "string" && props.title.trim()) return props.title.trim();
  if (typeof props.label === "string" && props.label.trim()) return props.label.trim();
  if (typeof props.name === "string" && props.name.trim()) return props.name.trim();
  return "";
}

function isBrowseActionsCell(cell: React.ReactElement): boolean {
  const props = cell.props as { "data-mobile-browse-actions"?: unknown };
  return props["data-mobile-browse-actions"] != null;
}

function nodeContainsDestructiveClass(node: React.ReactNode): boolean {
  if (node == null || typeof node === "boolean") return false;
  if (Array.isArray(node)) return node.some(nodeContainsDestructiveClass);
  if (!React.isValidElement(node)) return false;
  const props = node.props as { className?: string; children?: React.ReactNode; render?: React.ReactNode };
  if (typeof props.className === "string" && props.className.includes("destructive")) return true;
  return (
    nodeContainsDestructiveClass(props.children) ||
    nodeContainsDestructiveClass(props.render)
  );
}

function extractBrowseActions(node: React.ReactNode): MobileBrowseAction[] {
  const actions: MobileBrowseAction[] = [];

  const walk = (current: React.ReactNode): void => {
    if (current == null || typeof current === "boolean") return;
    if (Array.isArray(current)) {
      current.forEach(walk);
      return;
    }
    if (!React.isValidElement(current)) return;

    const props = current.props as {
      children?: React.ReactNode;
      href?: string;
      download?: unknown;
      onClick?: unknown;
      className?: string;
      type?: string;
      "aria-label"?: unknown;
      "data-slot"?: unknown;
    };
    const href = typeof props.href === "string" ? props.href : undefined;
    const isAnchor = href != null;
    const isButton =
      current.type === "button" || props.type === "button" || props["data-slot"] === "button";
    if (isAnchor || isButton) {
      const ariaLabel = typeof props["aria-label"] === "string" ? props["aria-label"].trim() : "";
      const visibleText = extractBrowseNodeText(current).trim();
      const label = visibleText || ariaLabel;
      if (label) {
        actions.push({
          id: `${actions.length}-${label}`,
          label,
          href,
          download: Boolean(props.download),
          destructive:
            (typeof props.className === "string" && props.className.includes("destructive")) ||
            nodeContainsDestructiveClass(current),
          iconOnly: !visibleText && Boolean(ariaLabel),
          onSelect:
            typeof props.onClick === "function"
              ? () => (props.onClick as (event?: unknown) => void)()
              : undefined,
        });
      }
      return;
    }
    walk(props.children);
  };

  walk(node);
  return actions;
}

function findFirstOnClick(node: React.ReactNode): (() => void) | undefined {
  if (node == null || typeof node === "boolean") return undefined;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findFirstOnClick(child);
      if (found) return found;
    }
    return undefined;
  }
  if (!React.isValidElement(node)) return undefined;

  const props = node.props as {
    onClick?: unknown;
    onActivate?: unknown;
    entry?: unknown;
    children?: React.ReactNode;
    render?: React.ReactNode;
    "data-list-primary-link"?: unknown;
  };
  if (typeof props.onClick === "function") {
    const isPrimaryLink = props["data-list-primary-link"] != null;
    const text = extractBrowseNodeText(node).trim();
    if (isPrimaryLink || text) {
      const handler = props.onClick as (event?: unknown) => void;
      return () => handler();
    }
  }
  if (typeof props.onActivate === "function" && props.entry != null) {
    const handler = props.onActivate as (entry: unknown) => void;
    const entry = props.entry;
    return () => handler(entry);
  }
  const fromRender = findFirstOnClick(props.render);
  if (fromRender) return fromRender;
  return findFirstOnClick(props.children);
}

function findExplicitBrowseBadge(node: React.ReactNode): string | undefined {
  if (node == null || typeof node === "boolean") return undefined;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findExplicitBrowseBadge(child);
      if (found) return found;
    }
    return undefined;
  }
  if (!React.isValidElement(node)) return undefined;

  const props = node.props as {
    "data-mobile-browse-badge"?: unknown;
    children?: React.ReactNode;
    render?: React.ReactNode;
  };
  const badge = props["data-mobile-browse-badge"];
  if (typeof badge === "string" && badge.trim()) return badge.trim();
  return findExplicitBrowseBadge(props.render) ?? findExplicitBrowseBadge(props.children);
}

function isBrowseBadgeComponentElement(node: React.ReactElement): boolean {
  const props = node.props as { className?: string };
  const className = typeof props.className === "string" ? props.className : "";
  if (className.includes("group/badge")) return true;
  if (className.includes("rounded-full") && className.includes("font-medium")) {
    const text = extractBrowseNodeText(node).trim();
    return Boolean(text) && text.length > 3;
  }
  return false;
}

function findBrowseBadgeComponent(node: React.ReactNode): string | undefined {
  if (node == null || typeof node === "boolean") return undefined;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findBrowseBadgeComponent(child);
      if (found) return found;
    }
    return undefined;
  }
  if (!React.isValidElement(node)) return undefined;

  const props = node.props as {
    children?: React.ReactNode;
    render?: React.ReactNode;
  };
  if (isBrowseBadgeComponentElement(node)) {
    return extractBrowseNodeText(node).trim() || undefined;
  }
  return findBrowseBadgeComponent(props.render) ?? findBrowseBadgeComponent(props.children);
}

function pickBrowseBadgeComponentIndex(cellNodes: React.ReactNode[]): number {
  for (let index = 0; index < cellNodes.length; index++) {
    if (findBrowseBadgeComponent(cellNodes[index])) return index;
  }
  return -1;
}

function resolveRowBrowseBadge(input: {
  cellTexts: Array<{ text: string }>;
  cellNodes: React.ReactNode[];
  headerForCell: (cellIndex: number) => string;
}): { badge?: string; badgeCellIndex: number } {
  for (let index = 0; index < input.cellNodes.length; index++) {
    const explicit = findExplicitBrowseBadge(input.cellNodes[index]);
    if (explicit) return { badge: explicit, badgeCellIndex: index };
  }

  const statusIndex = pickBrowseStatusColumnIndex(input.cellTexts, input.headerForCell);
  if (statusIndex >= 0) {
    return {
      badge: input.cellTexts[statusIndex]!.text.trim(),
      badgeCellIndex: statusIndex,
    };
  }

  const componentIndex = pickBrowseBadgeComponentIndex(input.cellNodes);
  if (componentIndex >= 0) {
    const badge = findBrowseBadgeComponent(input.cellNodes[componentIndex]);
    if (badge) return { badge, badgeCellIndex: componentIndex };
  }

  return { badgeCellIndex: -1 };
}

function resolveTone(className: unknown): MobileBrowseRow["tone"] | undefined {
  if (typeof className !== "string") return undefined;
  if (className.includes("destructive")) return "danger";
  if (className.includes("text-muted") || className.includes("opacity-")) return "muted";
  return undefined;
}

export function collectHeaderLabels(
  children: React.ReactNode,
  markers: MapTypeMarkers,
): string[] {
  const nodes = flattenChildren(children);
  const header = nodes.find((child) =>
    isElementOfType(child, [markers.Header, markers.TableHeader]),
  );
  if (!header) return [];

  const headerChildren = flattenChildren(
    (header.props as { children?: React.ReactNode }).children,
  );
  const headerRow =
    headerChildren.find((child) => isElementOfType(child, [markers.TableRow])) ??
    headerChildren[0];
  if (!headerRow) return [];

  const heads = flattenChildren(
    (headerRow.props as { children?: React.ReactNode }).children,
  ).filter((child) => isElementOfType(child, [markers.Head, markers.TableHead]));

  return heads.map((head) =>
    extractBrowseNodeText((head.props as { children?: React.ReactNode }).children).trim(),
  );
}

function collectBodyRows(
  children: React.ReactNode,
  markers: MapTypeMarkers,
): React.ReactElement[] {
  const nodes = flattenChildren(children);
  const body = nodes.find((child) => isElementOfType(child, [markers.Body]));
  if (!body) {
    // Fallback: alle Zeilen-ähnlichen direkten Kinder (ohne Header/Empty).
    return nodes.filter(
      (child) =>
        !isElementOfType(child, [markers.Header, markers.TableHeader, markers.EmptyRow]),
    );
  }
  return flattenChildren((body.props as { children?: React.ReactNode }).children);
}

/**
 * Liest den Empty-Copy aus einer `AppTableEmptyRow`, falls der Body nur/noch
 * eine Empty-Row enthält (Mapped-Rows dann leer).
 */
export function extractAppTableEmptyMessage(
  children: React.ReactNode,
  markers: MapTypeMarkers,
): React.ReactNode | null {
  const bodyRows = collectBodyRows(children, markers);
  const emptyRow = bodyRows.find((row) => isElementOfType(row, [markers.EmptyRow]));
  if (!emptyRow) return null;
  return (emptyRow.props as { children?: React.ReactNode }).children ?? null;
}

/**
 * Mappt AppTable-Children (Header/Body/Rows/Cells) auf MobileBrowseRow[].
 * Kein TanStack-Table nötig — rein aus React-Children.
 */
export function mapAppTableChildrenToMobileRows(
  children: React.ReactNode,
  markers: MapTypeMarkers,
): MobileBrowseRow[] {
  const headers = collectHeaderLabels(children, markers);
  const bodyRows = collectBodyRows(children, markers);
  const rows: MobileBrowseRow[] = [];

  bodyRows.forEach((rowEl, rowIndex) => {
    if (isElementOfType(rowEl, [markers.EmptyRow])) return;

    const rowProps = rowEl.props as {
      children?: React.ReactNode;
      className?: string;
      onClick?: unknown;
      id?: string;
      contextMenuActions?: AppContextMenuAction[];
    };

    const cells = flattenChildren(rowProps.children).filter((child) =>
      isElementOfType(child, [markers.Cell, markers.TableCell]),
    );
    if (cells.length === 0) return;

    const actionCells = cells.filter(isBrowseActionsCell);
    const dataCells = cells.filter((cell) => !isBrowseActionsCell(cell));

    const cellTexts = dataCells.map((cell) => ({
      text: extractBrowseNodeText(
        (cell.props as { children?: React.ReactNode }).children,
      ).trim(),
    }));

    const titleIndex = pickTitleIndexFromCells(dataCells, cellTexts);
    const dataCellNodes = dataCells.map(
      (cell) => (cell.props as { children?: React.ReactNode }).children,
    );
    const { badge, badgeCellIndex } = resolveRowBrowseBadge({
      cellTexts,
      cellNodes: dataCellNodes,
      headerForCell: (cellIndex) =>
        headers[cells.indexOf(dataCells[cellIndex]!)]?.trim() ?? "",
    });
    const metaIndexes = pickMobileBrowseMetaIndexes(cellTexts, titleIndex, [badgeCellIndex]);
    const title = titleIndex >= 0 ? cellTexts[titleIndex]!.text : cellTexts[0]?.text ?? "";

    const meta = metaIndexes.map((index) => ({
      label: headers[cells.indexOf(dataCells[index]!)]?.trim() ?? "",
      value: cellTexts[index]!.text,
    }));

    const rowOnClick =
      typeof rowProps.onClick === "function"
        ? () => (rowProps.onClick as (event?: unknown) => void)()
        : undefined;
    const cellOnClick = findFirstOnClick(dataCellNodes);
    const onOpen = resolveMobileBrowseOnOpen(
      rowOnClick,
      cellOnClick,
      rowProps.contextMenuActions,
    );
    const actions = actionCells.flatMap((cell) =>
      extractBrowseActions((cell.props as { children?: React.ReactNode }).children),
    );

    const key = rowEl.key != null ? String(rowEl.key) : undefined;
    const id =
      (typeof rowProps.id === "string" && rowProps.id) ||
      (key && !key.startsWith(".$") ? key.replace(/^\.\$/, "") : undefined) ||
      `row-${rowIndex}`;

    rows.push({
      id,
      title,
      meta,
      tone: resolveTone(rowProps.className),
      ...(badge ? { badge } : {}),
      ...(onOpen ? { onOpen } : {}),
      ...browseHrefFields(dataCellNodes),
      ...(actions.length > 0 ? { actions } : {}),
      ...(rowProps.contextMenuActions?.length
        ? { contextMenuActions: rowProps.contextMenuActions }
        : {}),
    });
  });

  return rows;
}

/** Mappt sichtbare TanStack-Zellen (BrowseDataTable) mit denselben Index-Regeln. */
export function mapTanStackVisibleCellsToMobileRow(input: {
  id: string;
  headers: string[];
  cellTexts: string[];
  onOpen?: () => void;
  tone?: MobileBrowseRow["tone"];
}): MobileBrowseRow {
  const cells = input.cellTexts.map((text) => ({ text: text.trim() }));
  const titleIndex = pickMobileBrowseTitleIndex(cells);
  const { badge, badgeCellIndex } = resolveRowBrowseBadge({
    cellTexts: cells,
    cellNodes: [],
    headerForCell: (cellIndex) => input.headers[cellIndex]?.trim() ?? "",
  });
  const metaIndexes = pickMobileBrowseMetaIndexes(cells, titleIndex, [badgeCellIndex]);
  const title = titleIndex >= 0 ? cells[titleIndex]!.text : cells[0]?.text ?? "";

  return {
    id: input.id,
    title,
    meta: metaIndexes.map((index) => ({
      label: input.headers[index]?.trim() ?? "",
      value: cells[index]!.text,
    })),
    tone: input.tone,
    ...(badge ? { badge } : {}),
    ...(input.onOpen ? { onOpen: input.onOpen } : {}),
  };
}
