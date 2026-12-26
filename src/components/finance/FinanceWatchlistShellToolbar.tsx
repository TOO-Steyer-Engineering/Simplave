"use client";

import { Suspense, useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useT } from "@/i18n/useT";
import type { FinanceSteeringWatchlistListItem } from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";
import { FinanceSteeringWatchlistActiveBar } from "@/components/finance/FinanceSteeringWatchlistActiveBar";
import { useFinanceWatchlistContextQuery } from "@/components/finance/useFinanceWatchlistContextQuery";
import {
  canMutateFinanceSteeringWatchlist,
  type FinanceSteeringWatchlistMutationCaps,
} from "@/lib/finance/finance-steering-watchlist-permissions";
import { FINANCE_STEERING_A9_WL_PARAM } from "@/lib/finance/finance-steering-watchlist-navigation";
import { Routes } from "@/lib/routes";

type Props = {
  watchlists: readonly FinanceSteeringWatchlistListItem[];
  watchlistsError?: string | null;
  mutationCaps: FinanceSteeringWatchlistMutationCaps;
};

function FinanceWatchlistShellToolbarInner({
  watchlists,
  watchlistsError,
  mutationCaps,
}: Props) {
  const t = useT();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const contextQuery = useFinanceWatchlistContextQuery();

  const activeWatchlistId = searchParams.get(FINANCE_STEERING_A9_WL_PARAM)?.trim() ?? "";
  const onSteering =
    pathname === Routes.finance.steering || pathname?.startsWith(`${Routes.finance.steering}/`);

  const activeWatchlists = useMemo(
    () => watchlists.filter((w) => !w.isArchived && w.steeringHref),
    [watchlists],
  );

  const activeWatchlist = activeWatchlistId
    ? activeWatchlists.find((w) => w.id === activeWatchlistId) ?? null
    : null;

  const activeCanMutate = activeWatchlist
    ? canMutateFinanceSteeringWatchlist(activeWatchlist, mutationCaps)
    : false;

  const showActiveBar = Boolean(activeWatchlist && onSteering);

  if (!showActiveBar && !watchlistsError) {
    return null;
  }

  return (
    <div
      className="flex min-w-0 shrink items-center gap-2 overflow-x-auto"
      data-testid="finance-watchlist-shell-toolbar"
    >
      {showActiveBar && activeWatchlist ? (
        <FinanceSteeringWatchlistActiveBar
          watchlist={{
            id: activeWatchlist.id,
            name: activeWatchlist.name,
            querySignature: activeWatchlist.querySignature,
          }}
          currentQuery={contextQuery}
          canMutate={activeCanMutate}
          placement="shell"
          showBadge={false}
        />
      ) : null}

      {watchlistsError ? (
        <p className="shrink-0 text-[10px] text-[var(--status-bad-fg)]" role="alert">
          {t("finance.steeringA9.watchlistsLoadError", { detail: watchlistsError })}
        </p>
      ) : null}
    </div>
  );
}

export function FinanceWatchlistShellToolbar(props: Props) {
  return (
    <Suspense fallback={null}>
      <FinanceWatchlistShellToolbarInner {...props} />
    </Suspense>
  );
}
