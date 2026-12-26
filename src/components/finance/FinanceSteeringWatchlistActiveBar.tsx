"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { useT } from "@/i18n/useT";
import {
  deleteFinanceSteeringWatchlist,
  updateFinanceSteeringWatchlistQuery,
} from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import { financeSteeringSingleViewQuerySignature } from "@/lib/finance/finance-steering-saved-views";
import { useFinanceSteeringEffectiveQuery } from "@/components/finance/FinanceSteeringLiveQueryContext";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { cn } from "@/lib/utils";

type Props = {
  watchlist: {
    id: string;
    name: string;
    querySignature: string;
  };
  currentQuery: FinanceSteeringSingleViewQuery;
  canMutate: boolean;
  /** `shell` = compact row in MainShell header; `page` = standalone banner in page body. */
  placement?: "page" | "shell";
  /** Hide name badge when watchlist is selected via shell ButtonGroup. */
  showBadge?: boolean;
};

const saveToneClass =
  "border-[var(--status-ok)] text-[var(--status-ok-fg)] hover:bg-[var(--status-ok-bg)] disabled:opacity-50";

const deleteToneClass =
  "ui-status ui-status--bad";

const shellSaveButtonClass = cn("h-7 px-2.5 text-xs", saveToneClass);

const shellDeleteButtonClass = cn("h-7 px-2.5 text-xs", deleteToneClass);

export function FinanceSteeringWatchlistActiveBar({
  watchlist,
  currentQuery: urlQuery,
  canMutate,
  placement = "page",
  showBadge = true,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const effectiveQuery = useFinanceSteeringEffectiveQuery(urlQuery);
  const currentSig = financeSteeringSingleViewQuerySignature(effectiveQuery);
  const hasDrift = watchlist.querySignature !== currentSig;
  const inShell = placement === "shell";
  const shellButtonSize = inShell ? "sm" : "xs";
  const shellButtonClass = inShell ? "h-7 px-2.5 text-xs" : undefined;

  const mapError = (code: string): string => {
    if (code === "forbidden_scope" || code === "forbidden") {
      return t("finance.steeringA9.watchlistActive.errorForbidden");
    }
    if (code === "not_found") return t("finance.steeringA9.watchlistActive.errorNotFound");
    if (code === "invalid_query") return t("finance.steeringA9.watchlistActive.errorInvalidQuery");
    return t("finance.steeringA9.watchlistActive.errorGeneric", { detail: code });
  };

  const onSave = () => {
    if (!canMutate) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await updateFinanceSteeringWatchlistQuery({ id: watchlist.id, query: effectiveQuery });
      if (res.error) {
        setFeedback({ kind: "error", text: mapError(res.error) });
        return;
      }
      setFeedback({ kind: "success", text: t("finance.steeringA9.watchlistActive.saveSuccess") });
      if (res.steeringHref) router.replace(res.steeringHref);
      else router.refresh();
    });
  };

  const onDelete = () => {
    if (!canMutate) return;
    const ok = window.confirm(t("finance.steeringA9.watchlistManage.deleteConfirm", { name: watchlist.name }));
    if (!ok) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteFinanceSteeringWatchlist(watchlist.id);
      if (res.error) {
        setFeedback({ kind: "error", text: mapError(res.error) });
        return;
      }
      router.push(Routes.finance.steering);
      router.refresh();
    });
  };

  const shellActionButtons = canMutate ? (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending || !hasDrift}
        onClick={onSave}
        className={shellSaveButtonClass}
        aria-busy={pending}
      >
        {pending
          ? t("finance.steeringA9.watchlistActive.saving")
          : t("finance.steeringA9.watchlistActive.save")}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={onDelete}
        aria-label={t("finance.steeringA9.watchlistManage.deleteAria", { name: watchlist.name })}
        className={shellDeleteButtonClass}
      >
        <Trash2 className="size-3.5" aria-hidden />
        {t("finance.steeringA9.watchlistActive.delete")}
      </Button>
    </>
  ) : null;

  if (inShell && !showBadge) {
    return <>{shellActionButtons}</>;
  }

  const hintText = hasDrift
    ? t("finance.steeringA9.watchlistActive.driftHint")
    : t("finance.steeringA9.watchlistActive.syncedHint");

  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-1.5",
        "w-full flex-wrap gap-2",
        !inShell &&
          "rounded-[5px] border border-[var(--theme-brand-callout-border)]/70 bg-[var(--theme-brand-callout-bg)]/70 px-3 py-2 dark:border-[var(--theme-brand-primary)]/60 dark:bg-[var(--theme-tint)]/25",
      )}
      data-testid="finance-steering-watchlist-active-bar"
      data-placement={placement}
      aria-busy={pending}
    >
      {showBadge ? (
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--theme-brand-primary)]/60 bg-[var(--theme-brand-callout-bg)]/90 px-2 py-0.5 font-semibold text-[var(--theme-ink)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/60 dark:text-[var(--theme-ink)]",
          inShell ? "text-[11px]" : "px-2.5 py-1 text-xs",
        )}
      >
        <Bookmark className={cn("shrink-0", inShell ? "size-3" : "size-3.5")} aria-hidden />
        {t("finance.steeringA9.watchlistActive.badge", { name: watchlist.name })}
      </span>
      ) : null}
      <p
        className={cn(
          "min-w-0 flex-1 leading-snug",
          inShell ? "truncate text-[11px]" : "min-w-[12rem] text-[11px]",
          hasDrift
            ? "font-medium text-[var(--status-warn-fg)]"
            : "text-[var(--theme-ink)]/85 dark:text-[var(--theme-ink)]/85",
        )}
        title={hintText}
      >
        {hasDrift
          ? t(
              inShell
                ? "finance.steeringA9.watchlistActive.driftHintCompact"
                : "finance.steeringA9.watchlistActive.driftHint",
            )
          : t("finance.steeringA9.watchlistActive.syncedHint")}
      </p>
      {canMutate ? (
        <div className="flex shrink-0 flex-nowrap items-center gap-1.5">
          <Button variant="outline" size="sm" type="button" disabled={pending || !hasDrift} onClick={onSave} className={buttonClasses({ variant: "outline", size: shellButtonSize, className: cn(shellButtonClass, saveToneClass), })}>
            {pending
              ? t("finance.steeringA9.watchlistActive.saving")
              : t("finance.steeringA9.watchlistActive.save")}
          </Button>
          <button
            type="button"
            disabled={pending}
            onClick={onDelete}
            aria-label={t("finance.steeringA9.watchlistManage.deleteAria", { name: watchlist.name })}
            className={buttonClasses({
              variant: "outline",
              size: shellButtonSize,
              className: cn(shellButtonClass, deleteToneClass),
            })}
          >
            <Trash2 className={cn(inShell ? "size-3.5" : "size-3.5")} aria-hidden />
            {t("finance.steeringA9.watchlistActive.delete")}
          </button>
        </div>
      ) : null}
      {feedback ? (
        <p
          className={cn(
            inShell ? "w-auto shrink-0 text-[10px]" : "w-full text-[11px]",
            feedback.kind === "error" ? "text-[var(--status-bad-fg)]" : "text-[var(--status-ok-fg)]",
          )}
          role={feedback.kind === "error" ? "alert" : "status"}
        >
          {feedback.text}
        </p>
      ) : null}
    </div>
  );
}
