"use client";

import { ShellHeaderInset } from "@/components/shell/ShellHeaderInset";
import { FinanceSteeringWatchlistActiveBar } from "@/components/finance/FinanceSteeringWatchlistActiveBar";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";

type Props = {
  watchlist: {
    id: string;
    name: string;
    querySignature: string;
  };
  currentQuery: FinanceSteeringSingleViewQuery;
  canMutate: boolean;
};

/** Mounts the active watchlist bar in the main shell header (beside sidebar toggle). */
export function FinanceSteeringWatchlistActiveBarInset(props: Props) {
  return (
    <ShellHeaderInset>
      <FinanceSteeringWatchlistActiveBar {...props} placement="shell" />
    </ShellHeaderInset>
  );
}
