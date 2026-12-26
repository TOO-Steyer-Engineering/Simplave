"use client";

import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PopoverTrigger } from "@/components/ui/popover";
import {
  LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS,
  LIST_BROWSE_SHELL_HEADER_MOBILE_ICON_BUTTON_CLASS,
} from "@/components/ui/list-browse-toolbar";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

type Props = {
  ariaLabel: string;
  filtersActive?: boolean;
};

/** Shell-Header: Scope-/Filter-Popover — nur Icon (SlidersHorizontal), Label per aria-label. */
export function BrowseScopePopoverTrigger({ ariaLabel, filtersActive }: Props) {
  const isMobile = useIsMobile();
  const iconButtonClass = isMobile
    ? LIST_BROWSE_SHELL_HEADER_MOBILE_ICON_BUTTON_CLASS
    : LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS;

  return (
    <PopoverTrigger
      render={
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className={cn(
            iconButtonClass,
            isMobile && "!h-[32px] !w-[32px] !min-h-[32px] !min-w-[32px]",
            filtersActive && "border-primary/50 bg-primary/5",
          )}
          aria-label={ariaLabel}
        />
      }
    >
      <SlidersHorizontal className={isMobile ? "size-4" : "size-3.5"} aria-hidden />
    </PopoverTrigger>
  );
}
