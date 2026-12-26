"use client";

import type { ReactNode } from "react";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { FinanceBrowsePageHintButton } from "@/components/finance/FinanceBrowsePageHintButton";
import { FinanceSteeringHeaderFilters } from "@/components/finance/FinanceSteeringHeaderFilters";

type SecondaryPanel = {
  title: string;
  content: ReactNode;
  count?: number;
};

type PageHint = {
  title: string;
  body: string;
};

type Props = {
  title: string;
  filtersTitle: string;
  filtersActive?: boolean;
  filtersContent: ReactNode;
  secondary?: SecondaryPanel | null;
  pageHint?: PageHint | null;
};

/** Steering-/Dashboard-Seiten: Titel + Filter-Popover im Sticky-Header (Browse-Referenz). */
export function FinanceSteeringShellHeader({
  title,
  filtersTitle,
  filtersActive,
  filtersContent,
  secondary,
  pageHint,
}: Props) {
  return (
    <ShellPageTitle
      title={title}
      trailing={
        <div className="flex shrink-0 items-center gap-2 overflow-visible">
          {pageHint ? <FinanceBrowsePageHintButton title={pageHint.title} body={pageHint.body} /> : null}
          <FinanceSteeringHeaderFilters
            filtersTitle={filtersTitle}
            filtersActive={filtersActive}
            filtersContent={filtersContent}
            secondary={secondary}
          />
        </div>
      }
    />
  );
}
