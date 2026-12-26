"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { FinanceSteeringWatchlistListItem } from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";
import { FinanceSteeringLiveQueryProvider } from "@/components/finance/FinanceSteeringLiveQueryContext";
import { FinanceWatchlistShellToolbar } from "@/components/finance/FinanceWatchlistShellToolbar";
import { ShellHeaderInset } from "@/components/shell/ShellHeaderInset";
import { isFinanceWatchlistShellRoute } from "@/lib/finance/finance-core-nav";
import type { FinanceSteeringWatchlistMutationCaps } from "@/lib/finance/finance-steering-watchlist-permissions";

type Props = {
  watchlists: readonly FinanceSteeringWatchlistListItem[];
  watchlistsError?: string | null;
  mutationCaps: FinanceSteeringWatchlistMutationCaps;
  children: ReactNode;
};

function FinanceWatchlistShellHeaderInset({
  watchlists,
  watchlistsError,
  mutationCaps,
}: Omit<Props, "children">) {
  const pathname = usePathname();
  if (!isFinanceWatchlistShellRoute(pathname)) return null;

  return (
    <ShellHeaderInset order={1}>
      <FinanceWatchlistShellToolbar
        watchlists={watchlists}
        watchlistsError={watchlistsError}
        mutationCaps={mutationCaps}
      />
    </ShellHeaderInset>
  );
}

/** Finance module shell: live query context + watchlist toolbar in MainShell header. */
export function FinanceShellChrome({
  watchlists,
  watchlistsError,
  mutationCaps,
  children,
}: Props) {
  return (
    <FinanceSteeringLiveQueryProvider>
      <FinanceWatchlistShellHeaderInset
        watchlists={watchlists}
        watchlistsError={watchlistsError}
        mutationCaps={mutationCaps}
      />
      {children}
    </FinanceSteeringLiveQueryProvider>
  );
}
