"use client";

import type { ReactNode } from "react";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { FinanceBrowsePageHintButton } from "@/components/finance/FinanceBrowsePageHintButton";
import { TrendComparisonFiltersPopover } from "@/components/finance/TrendComparisonFiltersPopover";

type Props = {
  title: string;
  filtersTitle: string;
  filtersActive?: boolean;
  filtersContent: ReactNode;
  pageHint?: { title: string; body: string } | null;
  children: ReactNode;
};

export function TrendComparisonPageShell({
  title,
  filtersTitle,
  filtersActive,
  filtersContent,
  pageHint,
  children,
}: Props) {
  return (
    <>
      <ShellPageTitle
        title={title}
        trailing={
          <div className="flex shrink-0 items-center gap-2 overflow-visible">
            {pageHint ? <FinanceBrowsePageHintButton title={pageHint.title} body={pageHint.body} /> : null}
            <TrendComparisonFiltersPopover title={filtersTitle} filtersActive={filtersActive}>
              {filtersContent}
            </TrendComparisonFiltersPopover>
          </div>
        }
      />
      {children}
    </>
  );
}
