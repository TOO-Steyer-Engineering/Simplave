"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import {
  deleteFinanceSteeringWatchlist,
  setFinanceSteeringWatchlistArchived,
  type FinanceSteeringWatchlistListItem,
} from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";
import { FinanceSteeringWatchlistQuerySummary } from "@/components/finance/FinanceSteeringWatchlistQuerySummary";
import {
  canMutateFinanceSteeringWatchlist,
  type FinanceSteeringWatchlistMutationCaps,
} from "@/lib/finance/finance-steering-watchlist-permissions";

export type FinanceSteeringWatchlistManageCaps = FinanceSteeringWatchlistMutationCaps;

function canMutateWatchlist(row: FinanceSteeringWatchlistListItem, caps: FinanceSteeringWatchlistManageCaps): boolean {
  return canMutateFinanceSteeringWatchlist(row, caps);
}

export function FinanceSteeringWatchlistManage({
  watchlists,
  caps,
}: {
  watchlists: readonly FinanceSteeringWatchlistListItem[];
  caps: FinanceSteeringWatchlistManageCaps;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);

  const active = watchlists.filter((w) => !w.isArchived);
  const archived = watchlists.filter((w) => w.isArchived);

  const mapActionError = (code: string): string => {
    if (code === "forbidden_scope" || code === "forbidden" || code === "unauthorized" || code === "no_tenant") {
      return t("finance.steeringA9.watchlistManage.errorForbidden");
    }
    if (code === "not_found") return t("finance.steeringA9.watchlistManage.errorNotFound");
    if (code === "invalid_id") return t("finance.steeringA9.watchlistManage.errorInvalidId");
    return t("finance.steeringA9.watchlistManage.actionError", { detail: code });
  };

  const run = async (fn: () => Promise<{ error?: string }>) => {
    setActionError(null);
    startTransition(async () => {
      const res = await fn();
      if (res.error) {
        setActionError(mapActionError(res.error));
        return;
      }
      router.refresh();
    });
  };

  const onArchive = (id: string, isArchived: boolean) => {
    void run(() => setFinanceSteeringWatchlistArchived({ id, isArchived }));
  };

  const onDelete = (row: FinanceSteeringWatchlistListItem) => {
    const ok = window.confirm(t("finance.steeringA9.watchlistManage.deleteConfirm", { name: row.name }));
    if (!ok) return;
    void run(() => deleteFinanceSteeringWatchlist(row.id));
  };

  if (watchlists.length === 0) {
    return (
      <p className="mt-3 text-[10px] ui-text-muted" role="status">
        {t("finance.steeringA9.watchlistManage.emptyAll")}
      </p>
    );
  }

  return (
    <div className="mt-4 border-t border-border pt-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide ui-text-strong">
        {t("finance.steeringA9.watchlistManage.heading")}
      </h3>
      <p className="mt-0.5 text-[10px] ui-text-muted">{t("finance.steeringA9.watchlistManage.intro")}</p>
      {actionError ? (
        <p className="ui-alert-error mt-2 text-[10px]" role="alert">
          {actionError}
        </p>
      ) : null}
      <ul className="mt-2 space-y-2" aria-label={t("finance.steeringA9.watchlistManage.activeListLabel")}>
        {active.map((w) => (
          <li
            key={w.id}
            className="ui-section-muted flex flex-wrap items-center justify-between gap-2 rounded-[5px] px-2.5 py-2 text-[11px]"
          >
            <div className="min-w-0 flex-1">
              {w.steeringHref ? (
                <Link href={w.steeringHref} className="ui-link font-medium">
                  {w.name}
                </Link>
              ) : (
                <span className="font-medium ui-text-strong">{w.name}</span>
              )}
              <span className="ml-1.5 text-[10px] ui-text-faint">
                (
                {t(
                  w.scope === "tenant"
                    ? "finance.steeringA9.scopeTenant"
                    : w.scope === "team"
                      ? "finance.steeringA9.scopeTeam"
                      : "finance.steeringA9.scopePersonal"
                )}
                )
              </span>
              <FinanceSteeringWatchlistQuerySummary
                query={w.query}
                labels={{ customerName: w.customerLabel, projectName: w.projectLabel }}
                variant="inline"
                className="mt-0.5 ui-text-muted"
              />
            </div>
            {canMutateWatchlist(w, caps) ? (
              <div className="flex shrink-0 flex-wrap gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7"
                  disabled={pending}
                  onClick={() => onArchive(w.id, true)}
                  aria-label={t("finance.steeringA9.watchlistManage.archiveAria", { name: w.name })}
                >
                  {t("finance.steeringA9.watchlistManage.archive")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-destructive hover:text-destructive"
                  disabled={pending}
                  onClick={() => onDelete(w)}
                  aria-label={t("finance.steeringA9.watchlistManage.deleteAria", { name: w.name })}
                >
                  {t("finance.steeringA9.watchlistManage.delete")}
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <h4 className="mt-3 text-[10px] font-semibold uppercase tracking-wide ui-text-secondary">
        {t("finance.steeringA9.watchlistManage.archivedHeading")}
      </h4>
      {archived.length === 0 ? (
        <p className="mt-1 text-[10px] ui-text-muted" role="status">
          {t("finance.steeringA9.watchlistManage.noArchived")}
        </p>
      ) : (
        <ul className="mt-1 space-y-2" aria-label={t("finance.steeringA9.watchlistManage.archivedListLabel")}>
          {archived.map((w) => (
            <li
              key={w.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-dashed border-border bg-muted/30 px-2.5 py-2 text-[11px]"
            >
              <span className="min-w-0 flex-1 font-medium ui-text-secondary">{w.name}</span>
              {canMutateWatchlist(w, caps) ? (
                <div className="flex shrink-0 flex-wrap gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7"
                    disabled={pending}
                    onClick={() => onArchive(w.id, false)}
                    aria-label={t("finance.steeringA9.watchlistManage.restoreAria", { name: w.name })}
                  >
                    {t("finance.steeringA9.watchlistManage.restore")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-destructive hover:text-destructive"
                    disabled={pending}
                    onClick={() => onDelete(w)}
                    aria-label={t("finance.steeringA9.watchlistManage.deleteAria", { name: w.name })}
                  >
                    {t("finance.steeringA9.watchlistManage.delete")}
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
