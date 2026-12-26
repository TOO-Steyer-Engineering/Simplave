"use client";

import type { ReactNode } from "react";
import { FinanceBrowsePageHintButton } from "@/components/finance/FinanceBrowsePageHintButton";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";

type PageHint = {
  title: string;
  body: string;
};

type Props = {
  title: string;
  searchId: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  filtersActive: boolean;
  onResetFilters: () => void;
  toolbarEnd?: ReactNode;
  trailing?: ReactNode;
  /** CircleHelp direkt links vor Spalten (Referenz: Atlas Mahn-Entwurf). */
  hint?: PageHint | null;
  okMessage?: string | null;
  count: number;
  countLabel: string;
  children: ReactNode;
};

/** Browse-Pattern für Finance-Dokumentlisten (Vertrieb / Belege). */
export function FinanceDocumentBrowseListShell({
  title,
  searchId,
  searchValue,
  onSearchChange,
  filtersActive,
  onResetFilters,
  toolbarEnd,
  trailing,
  hint,
  okMessage,
  count,
  countLabel,
  children,
}: Props) {
  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={title}
        searchId={searchId}
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        filtersActive={filtersActive}
        onResetFilters={onResetFilters}
        toolbarEnd={
          <>
            {hint ? <FinanceBrowsePageHintButton title={hint.title} body={hint.body} /> : null}
            {toolbarEnd}
          </>
        }
        trailing={trailing}
      />
      {okMessage ? (
        <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
          {okMessage}
        </div>
      ) : null}
      <ListBrowseTableSlot>{children}</ListBrowseTableSlot>
      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {count} {countLabel}
      </div>
    </ListBrowsePageFrame>
  );
}
