"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { useT } from "@/i18n/useT";
import { createFinanceSteeringWatchlist } from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";
import { FinanceSteeringWatchlistQuerySummary } from "@/components/finance/FinanceSteeringWatchlistQuerySummary";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import type { FinanceSteeringWatchlistScope } from "@/lib/finance/finance-steering-watchlists";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FINANCE_WATCHLIST_SHELL_BORDER_CLASS } from "@/lib/finance/finance-ui-patterns";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { formDialogContentClass } from "@/lib/ui/dialog-form-patterns";

type Caps = {
  canTenant: boolean;
  canTeam: boolean;
};

type ContextLabels = {
  customerName?: string | null;
  projectName?: string | null;
};

type FormProps = {
  query: FinanceSteeringSingleViewQuery;
  caps: Caps;
  layout: "inline" | "dialog";
  source: "overview" | "steering";
  contextLabels?: ContextLabels;
  onSaved?: () => void;
};

function FinanceSteeringWatchlistQuickAddForm({
  query,
  caps,
  layout,
  source,
  contextLabels,
  onSaved,
}: FormProps) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [scope, setScope] = useState<FinanceSteeringWatchlistScope>("personal");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!success) return;
    const id = window.setTimeout(() => setSuccess(false), 4000);
    return () => window.clearTimeout(id);
  }, [success]);

  const mapSaveError = (code: string): string => {
    if (code === "invalid_name") return t("finance.steeringA9.watchlistQuickAdd.errorInvalidName");
    if (code === "invalid_query") return t("finance.steeringA9.watchlistQuickAdd.errorInvalidQuery");
    if (code === "forbidden_scope") return t("finance.steeringA9.watchlistQuickAdd.errorForbiddenScope");
    if (code === "forbidden" || code === "unauthorized" || code === "no_tenant") {
      return t("finance.steeringA9.watchlistQuickAdd.errorForbiddenScope");
    }
    return t("finance.steeringA9.watchlistQuickAdd.errorGeneric", { detail: code });
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const res = await createFinanceSteeringWatchlist({ name: n, query, scope });
      if (res.error) {
        setError(mapSaveError(res.error));
        return;
      }
      setName("");
      onSaved?.();
      if (res.steeringHref) {
        router.push(res.steeringHref);
        return;
      }
      setSuccess(true);
      router.refresh();
    });
  };

  const preview = (
    <FinanceSteeringWatchlistQuerySummary
      query={query}
      labels={contextLabels}
      variant="preview"
      source={source}
      className={layout === "dialog" ? "mt-1" : "mt-2"}
    />
  );

  const form = (
    <form
      onSubmit={onSubmit}
      className={cn("flex flex-wrap items-end gap-2", layout === "inline" ? "mt-2" : "mt-3")}
      aria-busy={pending}
    >
      <div className="min-w-[10rem] flex-1">
        <label htmlFor="a9-wl-name" className="block text-[10px] text-muted-foreground">
          {t("finance.steeringA9.watchlistQuickAdd.nameLabel")}
        </label>
        <input
          id="a9-wl-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          disabled={pending}
          className="mt-0.5 h-8 w-full rounded-[5px] border border-input bg-background px-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>
      {(caps.canTenant || caps.canTeam) && (
        <div>
          <label htmlFor="a9-wl-scope" className="block text-[10px] text-muted-foreground">
            {t("finance.steeringA9.watchlistQuickAdd.scopeLabel")}
          </label>
          <NativeSelect
            id="a9-wl-scope"
            value={scope}
            onChange={(e) => setScope(e.target.value as FinanceSteeringWatchlistScope)}
            disabled={pending}
            className="mt-0.5 h-8 rounded-[5px] border border-input bg-background px-2 text-xs disabled:cursor-not-allowed disabled:opacity-60"
          >
            <option value="personal">{t("finance.steeringA9.watchlistQuickAdd.scopePersonal")}</option>
            {caps.canTeam ? (
              <option value="team">{t("finance.steeringA9.watchlistQuickAdd.scopeTeam")}</option>
            ) : null}
            {caps.canTenant ? (
              <option value="tenant">{t("finance.steeringA9.watchlistQuickAdd.scopeTenant")}</option>
            ) : null}
          </NativeSelect>
        </div>
      )}
      <button
        type="submit"
        disabled={pending || !name.trim()}
        className={cn(
          "h-8 rounded px-3 text-xs font-medium text-white disabled:opacity-50",
          layout === "inline"
            ? "bg-[var(--theme-button-primary-bg)] hover:bg-[var(--theme-interactive-hover)]"
            : "bg-primary text-primary-foreground hover:bg-primary/90",
        )}
      >
        {pending ? t("finance.steeringA9.watchlistQuickAdd.saving") : t("finance.steeringA9.watchlistQuickAdd.save")}
      </button>
    </form>
  );

  if (layout === "dialog") {
    return (
      <div data-testid="finance-steering-watchlist-quick-add-form">
        {preview}
        {form}
        {success ? (
          <p className="mt-2 text-xs text-[var(--status-ok-fg)]" role="status" aria-live="polite">
            {t("finance.steeringA9.watchlistQuickAdd.success")}
          </p>
        ) : null}
        {error ? (
          <p className="mt-2 text-xs text-[var(--status-bad-fg)]" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className="rounded-[5px] border border-[var(--theme-brand-callout-border)] bg-white/80 p-3 dark:border-[var(--theme-brand-primary)]/50 dark:bg-[var(--theme-tint)]/20"
      data-testid="finance-steering-watchlist-quick-add"
    >
      <p className="text-xs font-semibold text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
        {t("finance.steeringA9.watchlistQuickAdd.title")}
      </p>
      <p className="mt-0.5 text-[10px] text-[var(--theme-ink)]/85 dark:text-[var(--theme-ink)]/85">
        {t("finance.steeringA9.watchlistQuickAdd.hint")}
      </p>
      {preview}
      {form}
      {success ? (
        <p className="mt-1 text-[10px] text-[var(--status-ok-fg)]" role="status" aria-live="polite">
          {t("finance.steeringA9.watchlistQuickAdd.success")}
        </p>
      ) : null}
      {error ? (
        <p className="mt-1 text-[10px] text-[var(--status-bad-fg)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type Props = {
  query: FinanceSteeringSingleViewQuery;
  caps: Caps;
  source: "overview" | "steering";
  contextLabels?: ContextLabels;
  /** `shellButton` — Label-Button; `shellIcon` — Icon-only mit HoverCard (Browse-Shell-Header). */
  trigger?: "link" | "shellButton" | "shellIcon";
};

export function FinanceSteeringWatchlistQuickAdd({ query, caps, source, contextLabels }: Props) {
  return (
    <FinanceSteeringWatchlistQuickAddForm
      query={query}
      caps={caps}
      layout="inline"
      source={source}
      contextLabels={contextLabels}
    />
  );
}

export function FinanceSteeringWatchlistQuickAddDialog({
  query,
  caps,
  source,
  contextLabels,
  trigger = "link",
}: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);

  const openDialogLabel = t("finance.steeringA9.watchlistQuickAdd.openDialog");
  const openDialogHint = t("finance.steeringA9.watchlistQuickAdd.hint");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger === "shellIcon" ? (
        <BrowseHoverHint
          title={openDialogLabel}
          body={openDialogHint}
          render={
            <DialogTrigger
              nativeButton
              render={
                <Button
                  variant="outline"
                  size="icon-sm"
                  type="button"
                  className="size-8 shrink-0"
                  aria-label={openDialogLabel}
                  data-testid="finance-steering-watchlist-quick-add-trigger"
                />
              }
            />
          }
        >
          <Plus className="size-3.5" aria-hidden />
        </BrowseHoverHint>
      ) : (
        <DialogTrigger
          nativeButton={trigger !== "link"}
          render={
            trigger === "shellButton" ? (
              <Button
                variant="outline"
                size="sm"
                type="button"
                className={cn("h-7 px-2.5 text-xs", FINANCE_WATCHLIST_SHELL_BORDER_CLASS)}
                data-testid="finance-steering-watchlist-quick-add-trigger"
              />
            ) : (
              <span
                className={cn(
                  shellInlineLinkClasses(
                    "inline-flex items-center gap-1 text-[11px] font-semibold normal-case",
                  ),
                  "shrink-0",
                )}
                data-testid="finance-steering-watchlist-quick-add-trigger"
              />
            )
          }
        >
          <Plus className="size-3" aria-hidden />
          {openDialogLabel}
        </DialogTrigger>
      )}
      <DialogContent className={formDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("finance.steeringA9.watchlistQuickAdd.title")}</DialogTitle>
          <DialogDescription>{t("finance.steeringA9.watchlistQuickAdd.hint")}</DialogDescription>
        </DialogHeader>
        <ModalDialogBody variant="form">
        <FinanceSteeringWatchlistQuickAddForm
          query={query}
          caps={caps}
          layout="dialog"
          source={source}
          contextLabels={contextLabels}
          onSaved={() => setOpen(false)}
        />
        </ModalDialogBody>
      </DialogContent>
    </Dialog>
  );
}
