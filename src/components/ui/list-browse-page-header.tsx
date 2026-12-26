"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { ShellPageHintButton } from "@/components/shell/ShellPageHintButton";
import { ShellPageStatusHintButton } from "@/components/shell/ShellPageStatusHintButton";
import { InventoryBarcodeScanner } from "@/components/inventory/InventoryBarcodeScanner";
import { ListBrowseToolbar } from "@/components/ui/list-browse-toolbar";
import { ListBrowseMobileToolsSlot } from "@/components/ui/list-browse-mobile-tools";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import { MOBILE_ICON_ONLY_ACTIONS_CLASS } from "@/lib/ui/mobile-tap";
import { MOBILE_FIRST_CHROME_ROW_CLASS } from "@/lib/ui/mobile-viewport";
import { cn } from "@/lib/utils";

type PageHint = {
  title: string;
  body: string;
};

type StatusHint = PageHint & {
  tone?: "amber" | "rose";
};

type Props = {
  title?: ReactNode;
  /** @deprecated Kontext steht in Sidebar-Hover oder Shell-Header-Infobox */
  description?: ReactNode;
  hint?: PageHint;
  /** Gelbes/rotes Status-Icon (z. B. Bank-Hinweise). */
  statusHint?: StatusHint;
  /** false = nur Aktionen in der Shell-Kopfzeile, kein Seitentitel. */
  showTitle?: boolean;
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchId?: string;
  searchPlaceholder?: string;
  filtersActive?: boolean;
  onResetFilters?: () => void;
  /** z. B. `ListTableColumnVisibility` */
  toolbarEnd?: ReactNode;
  /** CSV/Excel — direkt links vor Spalten (Referenz: Kontaktbuch). */
  exportActions?: ReactNode;
  /** Primär-CTA (z. B. „Neuer Kontakt“) — links vor Export/Spalten/Suche. */
  trailing?: ReactNode;
  /** Barcode-/Scanner-Suche in der Toolbar. */
  barcodeMode?: boolean;
  /** Nach Kamerascan — Standard: `onSearchChange`. */
  onBarcodeDetected?: (code: string) => void;
  /** Header-Toolbar ohne Stretch — einzeilig mit kompakten Dropdowns. */
  grow?: boolean;
  /** Standard: keine lokale Textsuche (globale Suche via `?q=`). Explizit `true` für Barcode-/Listen-Suche. */
  showSearch?: boolean;
  /** Handy: Suche als Icon, das die übrigen Aktionen ausblendet. Standard: an. */
  collapsibleSearch?: boolean;
  /** `content` = Toolbar im Seiteninhalt (eingebettete Hubs), nicht im Shell-Kopf. */
  placement?: "header" | "content";
};

/**
 * Browse-Listen: Titel + Aktionen in `MainShellHeader`.
 * Reihenfolge: Primär-CTA | Export | Spalten | Reset | Suche.
 * Handy: Filter/Import/Export in der Zählzeile (`Filter & Export`), nicht in der Leiste.
 */
export function ListBrowsePageHeader({
  title,
  description: _description,
  hint,
  statusHint,
  showTitle = true,
  searchValue,
  onSearchChange,
  searchId,
  searchPlaceholder,
  filtersActive,
  onResetFilters,
  toolbarEnd,
  exportActions,
  trailing,
  barcodeMode,
  onBarcodeDetected,
  grow = false,
  showSearch = false,
  collapsibleSearch = true,
  placement = "header",
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const [scannerOpen, setScannerOpen] = useState(false);
  const forceContent = placement === "content";
  const inPageChrome = forceContent;
  const applyScan = onBarcodeDetected ?? onSearchChange;
  const scanAction =
    isMobile && barcodeMode
      ? {
          label: t("inventory.scanButton"),
          onClick: () => setScannerOpen(true),
        }
      : undefined;
  const scanner =
    barcodeMode && isMobile ? (
      <InventoryBarcodeScanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={applyScan}
      />
    ) : null;

  const statusHintNode = statusHint ? (
    <ShellPageStatusHintButton
      title={statusHint.title}
      body={statusHint.body}
      tone={statusHint.tone}
    />
  ) : null;
  const hintNode = hint ? (
    <ShellPageHintButton title={hint.title} body={hint.body} />
  ) : null;

  const showHeaderToolbar = !isMobile || showSearch;

  const toolbar = (
    <ListBrowseToolbar
      placement={inPageChrome ? "content" : "header"}
      searchId={searchId}
      searchValue={searchValue}
      onSearchChange={onSearchChange}
      searchPlaceholder={searchPlaceholder}
      filtersActive={filtersActive}
      onResetFilters={isMobile ? undefined : onResetFilters}
      leading={
        <>
          {isMobile ? null : hintNode}
          {isMobile ? null : trailing}
          {isMobile ? null : exportActions}
        </>
      }
      toolbarEnd={
        <>
          {isMobile ? null : statusHintNode}
          {isMobile ? null : toolbarEnd}
        </>
      }
      barcodeMode={barcodeMode}
      grow={grow}
      showSearch={showSearch}
      collapsibleSearch={collapsibleSearch}
    />
  );

  const mobileTools =
    isMobile && (exportActions || toolbarEnd || trailing || onResetFilters || scanAction) ? (
      <ListBrowseMobileToolsSlot
        filter={toolbarEnd}
        exportActions={exportActions}
        trailing={trailing}
        onResetFilters={onResetFilters}
        filtersActive={filtersActive}
        scanAction={scanAction}
      />
    ) : null;

  const toolbarWrap = (
    <div
      data-mobile-browse-header
      className={cn(
        "flex min-w-0 items-center gap-2 overflow-visible",
        isMobile
          ? "w-full shrink-0 flex-nowrap justify-end"
          : "shrink-0 flex-nowrap justify-end",
      )}
    >
      {toolbar}
    </div>
  );

  if (inPageChrome) {
    if (!showHeaderToolbar) {
      return (
        <>
          {mobileTools}
          {scanner}
        </>
      );
    }
    return (
      <>
        <div
          data-mobile-first-chrome={!forceContent ? true : undefined}
          data-browse-inpage-header={forceContent ? true : undefined}
          className={cn(
            forceContent
              ? "flex min-h-7 shrink-0 flex-wrap items-center justify-end gap-2"
              : cn(MOBILE_FIRST_CHROME_ROW_CLASS, MOBILE_ICON_ONLY_ACTIONS_CLASS),
          )}
        >
          {toolbarWrap}
          {mobileTools}
        </div>
        {scanner}
      </>
    );
  }

  return (
    <>
      {showHeaderToolbar ? (
        <ShellPageTitle title={showTitle ? title : undefined} trailing={toolbarWrap} />
      ) : null}
      {mobileTools}
      {scanner}
    </>
  );
}
