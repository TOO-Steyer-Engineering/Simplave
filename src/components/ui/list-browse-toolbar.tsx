"use client";

import type { ReactNode } from "react";
import { FilterX, ScanBarcode, Search, X } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MOBILE_TAP_SECONDARY_ROW_CLASS, MOBILE_TAP_SECONDARY_TARGET_CLASS } from "@/lib/ui/mobile-tap";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

export const BROWSE_SEARCH_INPUT_WIDTH_CLASS = "w-[14rem]";

/** Shell-Header (41px): gleiche Höhe wie `Button size="sm"` / `icon-sm` (h-7). */
export const LIST_BROWSE_SHELL_HEADER_INPUT_CLASS = cn(
  BROWSE_SEARCH_INPUT_WIDTH_CLASS,
  "h-7 min-h-7 max-h-7 shrink-0 py-0 text-sm",
);

/** Shell-Header: Primär-/Outline-CTAs — gleiche Höhe wie Suche (h-7, py-0). */
export const LIST_BROWSE_SHELL_HEADER_BUTTON_CLASS =
  "inline-flex h-7 min-h-7 max-h-7 shrink-0 items-center justify-center py-0 leading-none";

/** Shell-Header: Primär-CTA — gleiche sichtbare Box wie Outline (grauer Rand, gefüllte Fläche innen). */
export const LIST_BROWSE_SHELL_HEADER_PRIMARY_BUTTON_CLASS = cn(
  LIST_BROWSE_SHELL_HEADER_BUTTON_CLASS,
  "!border-[var(--theme-brand-primary)] !bg-[var(--theme-brand-primary)] !text-[var(--fg-on-accent)] hover:!border-[var(--theme-brand-secondary)] hover:!bg-[var(--theme-brand-secondary)] hover:!text-[var(--fg-on-accent)]",
);

/** Shell-Header: Icon-only-CTAs — size-7 (28px), wie Spalten/Export. */
export const LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS = "shrink-0";

/** Shell-Header Mobile: 32×32px Tippfläche für sekundäre Icon-Buttons (`size-8`). */
export const LIST_BROWSE_SHELL_HEADER_MOBILE_ICON_BUTTON_CLASS =
  `${MOBILE_TAP_SECONDARY_TARGET_CLASS} shrink-0`;

/** Shell-Header Mobile: leading/toolbarEnd-Icons (Export, Spalten) auf 32×32px. */
export const LIST_BROWSE_SHELL_HEADER_MOBILE_TOOLBAR_ICON_UPSIZE_CLASS =
  "[&_button:has(svg)]:!h-[32px] [&_button:has(svg)]:!w-[32px] [&_a:has(svg)]:!h-[32px] [&_a:has(svg)]:!w-[32px]";

/** Shell-Header: NativeSelect `size="sm"` — gleiche Höhe wie Suche (h-7). */
export const LIST_BROWSE_SHELL_HEADER_SELECT_CLASS = cn(
  "h-7 shrink-0 min-w-[10rem] max-w-[16rem]",
);

/** Shell-Header: Select nur so breit wie der gewählte Text (kein Stretch). */
export const LIST_BROWSE_SHELL_HEADER_SELECT_FIT_CLASS = cn(
  "h-7 w-fit shrink-0",
  "[&_[data-slot=native-select]]:w-auto [&_[data-slot=native-select]]:min-w-0",
);

type Props = {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchId?: string;
  searchPlaceholder?: string;
  /** Tabellenkopf-Filter, Sortierung, Suche — Reset nur wenn gesetzt. */
  filtersActive?: boolean;
  onResetFilters?: () => void;
  /** z. B. Spalten-Sichtbarkeit — vor Reset und Suche (Header). */
  toolbarEnd?: ReactNode;
  /** Export-Icons — direkt links vor Spalten (Header). */
  leading?: ReactNode;
  /** Barcode-/Scanner-freundliche Suche (breiteres Feld, Scan-Icon). */
  barcodeMode?: boolean;
  /** `header` = MainShellHeader neben Seitentitel; `content` = Legacy im Seiteninhalt. */
  placement?: "header" | "content";
  /** Header: `false` = keine volle Breite, einzeilig (kompakte Dropdowns). Standard: `true`. */
  grow?: boolean;
  /** Standard: keine lokale Textsuche (globale Suche via `?q=`). */
  showSearch?: boolean;
  /**
   * Handy: Such-Icon rechts. Tippen blendet die übrigen Toolbar-Aktionen aus
   * und zeigt das Suchfeld.
   */
  collapsibleSearch?: boolean;
};

/** Suche + Spalten + optional Reset. Standard: `placement="header"` via `ListBrowsePageHeader`. */
export function ListBrowseToolbar({
  searchValue,
  onSearchChange,
  searchId = "browse-search",
  searchPlaceholder,
  filtersActive = false,
  onResetFilters,
  toolbarEnd,
  leading,
  barcodeMode = false,
  placement = "content",
  grow = true,
  showSearch = false,
  collapsibleSearch = false,
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const headerMobile = placement === "header" && isMobile;
  const [searchOpen, setSearchOpen] = useState(() => Boolean(searchValue.trim()));

  useEffect(() => {
    if (searchValue.trim()) setSearchOpen(true);
  }, [searchValue]);

  const collapseSearch = headerMobile && collapsibleSearch;
  const showSearchField = showSearch && (!collapseSearch || searchOpen);

  const resetLabel = t("common.reset");
  const resetHint = t("common.browseResetHint");
  const headerIconButtonClass = headerMobile
    ? LIST_BROWSE_SHELL_HEADER_MOBILE_ICON_BUTTON_CLASS
    : LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS;

  const resetButton = onResetFilters ? (
    placement === "header" ? (
      <BrowseHoverHint
        title={resetLabel}
        body={resetHint}
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className={headerIconButtonClass}
            disabled={!filtersActive}
            onClick={onResetFilters}
            aria-label={resetLabel}
          />
        }
      >
        <FilterX className="size-4" aria-hidden />
      </BrowseHoverHint>
    ) : filtersActive ? (
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        className="shrink-0"
        onClick={onResetFilters}
        aria-label={resetLabel}
        title={resetLabel}
      >
        <FilterX className="size-4" aria-hidden />
      </Button>
    ) : null
  ) : null;

  const searchInput = (
    <div
      className={cn(
        "relative shrink-0",
        headerMobile
          ? collapseSearch
            ? "min-w-0 flex-1"
            : "w-full basis-full"
          : barcodeMode
            ? "w-[18rem]"
            : BROWSE_SEARCH_INPUT_WIDTH_CLASS,
      )}
    >
      {barcodeMode ? (
        <ScanBarcode
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
      ) : null}
      <Input
        id={searchId}
        type="search"
        value={searchValue}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={
          searchPlaceholder ??
          (barcodeMode ? t("inventory.barcodeSearchPlaceholder") : t("common.searchAllContent"))
        }
        className={
          placement === "header"
            ? cn(
                headerMobile
                  ? cn(
                      MOBILE_TAP_SECONDARY_ROW_CLASS,
                      "py-0 text-sm md:w-auto",
                      collapseSearch ? "w-full min-w-0 flex-1" : "w-full",
                    )
                  : LIST_BROWSE_SHELL_HEADER_INPUT_CLASS,
                barcodeMode && "w-full pl-9",
              )
            : cn(
                headerMobile ? "w-full" : BROWSE_SEARCH_INPUT_WIDTH_CLASS,
                barcodeMode && "pl-9",
              )
        }
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
      />
    </div>
  );

  return (
    <div
      className={
        placement === "header"
          ? cn(
              "flex min-w-0 items-center gap-2 overflow-visible",
              "justify-end",
              grow
                ? headerMobile
                  ? cn("w-full flex-nowrap overflow-x-auto", LIST_BROWSE_SHELL_HEADER_MOBILE_TOOLBAR_ICON_UPSIZE_CLASS)
                  : "flex-1 flex-nowrap"
                : headerMobile
                  ? cn("w-full flex-nowrap overflow-x-auto", LIST_BROWSE_SHELL_HEADER_MOBILE_TOOLBAR_ICON_UPSIZE_CLASS)
                  : "shrink-0 flex-nowrap",
            )
          : cn(
              "flex shrink-0 flex-wrap items-center gap-2",
              headerMobile && "w-full",
            )
      }
    >
      {placement === "header" ? (
        collapseSearch && searchOpen ? (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className={headerIconButtonClass}
              aria-label={t("common.back")}
              onClick={() => setSearchOpen(false)}
            >
              <X className="size-4" aria-hidden />
            </Button>
            {showSearchField ? searchInput : null}
          </>
        ) : (
          <>
            {leading}
            {toolbarEnd}
            {resetButton}
            {collapseSearch && showSearch ? (
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                className={headerIconButtonClass}
                aria-label={t("common.search")}
                onClick={() => setSearchOpen(true)}
              >
                <Search className="size-4" aria-hidden />
              </Button>
            ) : showSearchField ? (
              searchInput
            ) : null}
          </>
        )
      ) : (
        <>
          {showSearchField ? searchInput : null}
          {toolbarEnd}
          {resetButton}
        </>
      )}
    </div>
  );
}
