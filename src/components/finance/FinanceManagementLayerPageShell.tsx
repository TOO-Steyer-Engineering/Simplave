"use client";

import type { ReactNode } from "react";
import { FinanceSteeringShellHeader } from "@/components/finance/FinanceSteeringShellHeader";

type Props = {
  title: string;
  filtersTitle: string;
  filtersActive?: boolean;
  filtersContent: ReactNode;
  pageHint?: { title: string; body: string } | null;
  children: ReactNode;
};

/** Phase-2-/Snapshot-Seiten mit ManagementLayer-Filterformular im Header-Popover. */
export function FinanceManagementLayerPageShell({
  title,
  filtersTitle,
  filtersActive,
  filtersContent,
  pageHint,
  children,
}: Props) {
  return (
    <>
      <FinanceSteeringShellHeader
        title={title}
        filtersTitle={filtersTitle}
        filtersActive={filtersActive}
        filtersContent={filtersContent}
        pageHint={pageHint}
      />
      {children}
    </>
  );
}
