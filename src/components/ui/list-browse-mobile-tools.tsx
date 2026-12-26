"use client";

import { FilterX, ScanBarcode } from "lucide-react";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/i18n/useT";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { BrowseMobileToolsMenuProvider } from "@/components/ui/browse-mobile-tools-menu-context";
import { cn } from "@/lib/utils";

type Props = {
  filter?: ReactNode;
  exportActions?: ReactNode;
  trailing?: ReactNode;
  onResetFilters?: () => void;
  filtersActive?: boolean;
  scanAction?: {
    label: string;
    onClick: () => void;
  };
};

const MOBILE_TOOLS_MENU_CLASS = cn(
  "flex flex-col gap-1",
  "[&_:is(button,a)]:flex",
  "[&_:is(button,a)]:!h-9",
  "[&_:is(button,a)]:!min-h-9",
  "[&_:is(button,a)]:!w-full",
  "[&_:is(button,a)]:!min-w-0",
  "[&_:is(button,a)]:justify-start",
  "[&_:is(button,a)]:gap-2",
  "[&_:is(button,a)]:!overflow-visible",
  "[&_:is(button,a)]:!px-2",
  "[&_:is(button,a)]:text-sm",
  "[&_:is(button,a)]:whitespace-nowrap",
  "[&_:is(button,a)[aria-label]:not(:has(:not(svg)))]:after:content-[attr(aria-label)]",
);

/** Handy: Filter + Export als Select-Gruppe in der Tabellen-Zählzeile. */
export function ListBrowseMobileToolsSlot({
  filter,
  exportActions,
  trailing,
  onResetFilters,
  filtersActive = false,
  scanAction,
}: Props) {
  const t = useT();
  const [host, setHost] = useState<Element | null>(null);

  useLayoutEffect(() => {
    const find = () => document.querySelector(".browse-count-footer");
    setHost(find());
    const mo = new MutationObserver(() => setHost(find()));
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);

  const resetLabel = t("common.reset");
  const hasMenuItems = Boolean(filter || exportActions || trailing || onResetFilters);
  const hasItems = Boolean(hasMenuItems || scanAction);

  if (!host || !hasItems) return null;

  return createPortal(
    <span data-browse-mobile-tools="" className="ml-auto inline-flex shrink-0 items-center gap-1">
      {scanAction ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 rounded-[2px] gap-1 px-2 text-xs"
          onClick={scanAction.onClick}
        >
          <ScanBarcode className="size-3.5" aria-hidden />
          {scanAction.label}
        </Button>
      ) : null}
      {hasMenuItems ? (
      <Popover>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 rounded-[2px] px-2 text-xs"
            />
          }
        >
          {t("common.filterAndExport")}
        </PopoverTrigger>
        <PopoverContent
          align="end"
          side="top"
          className="w-auto min-w-56 rounded-[2px] p-2"
        >
          <div data-browse-mobile-tools-menu="" className={MOBILE_TOOLS_MENU_CLASS}>
            <BrowseMobileToolsMenuProvider>
              {filter}
              {trailing}
              {exportActions}
              {onResetFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-start"
                  disabled={!filtersActive}
                  onClick={onResetFilters}
                >
                  <FilterX className="size-4" aria-hidden />
                  <span>{resetLabel}</span>
                </Button>
              ) : null}
            </BrowseMobileToolsMenuProvider>
          </div>
        </PopoverContent>
      </Popover>
      ) : null}
    </span>,
    host,
  );
}
