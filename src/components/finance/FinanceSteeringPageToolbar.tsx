"use client";

import type { ReactNode } from "react";
import { FinanceSteeringActiveFiltersBar } from "@/components/finance/FinanceSteeringActiveFiltersBar";

type Props = {
  summary: ReactNode;
  filtersTitle: string;
  filtersOpenLabel: string;
  filtersContent: ReactNode;
  signalsTitle?: string;
  signalsOpenLabel?: string;
  signalsCount?: number;
  showSignals?: boolean;
  signalsContent?: ReactNode;
  secondary?: null;
};

/** @deprecated Filter-Trigger sitzen im Shell-Header (`FinanceSteeringShellHeader`). Nur noch Kontextleiste. */
export function FinanceSteeringPageToolbar({ summary }: Pick<Props, "summary">) {
  return <FinanceSteeringActiveFiltersBar summary={summary} />;
}
