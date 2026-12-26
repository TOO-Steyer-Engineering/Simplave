"use client";

import type { ReactNode } from "react";
import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";

type Props = {
  title: string;
  filtersActive?: boolean;
  children: ReactNode;
};

/** Trend-Vergleich: GET-Filterformular im Shell-Header-Popover. */
export function TrendComparisonFiltersPopover({ title, filtersActive, children }: Props) {
  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={title} filtersActive={filtersActive} />
      <PopoverContent
        className="w-[min(24rem,calc(100vw-2rem))] max-h-[min(70vh,32rem)] overflow-y-auto"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{title}</PopoverTitle>
        </PopoverHeader>
        {children}
      </PopoverContent>
    </Popover>
  );
}
