"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { useT } from "@/i18n/useT";
import { deleteFinanceSteeringWatchlist } from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";
import type { FinanceSteeringWatchlistListItem } from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";
import {
  canMutateFinanceSteeringWatchlist,
  type FinanceSteeringWatchlistMutationCaps,
} from "@/lib/finance/finance-steering-watchlist-permissions";

export function FinanceSteeringWatchlistDeleteButton({
  watchlist,
  caps,
}: {
  watchlist: Pick<FinanceSteeringWatchlistListItem, "id" | "name" | "scope" | "createdBySelf">;
  caps: FinanceSteeringWatchlistMutationCaps;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (!canMutateFinanceSteeringWatchlist(watchlist, caps)) return null;

  const onDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const ok = window.confirm(t("finance.steeringA9.watchlistManage.deleteConfirm", { name: watchlist.name }));
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteFinanceSteeringWatchlist(watchlist.id);
      if (!res.error) router.refresh();
    });
  };

  return (
    <button
      type="button"
      disabled={pending}
      onClick={onDelete}
      aria-label={t("finance.steeringA9.watchlistManage.deleteAria", { name: watchlist.name })}
      className="ml-auto shrink-0 rounded p-1 text-muted-foreground hover:bg-[var(--status-bad-bg)] hover:text-[var(--status-bad-fg)] disabled:opacity-50"
    >
      <Trash2 className="size-3.5" aria-hidden />
    </button>
  );
}
