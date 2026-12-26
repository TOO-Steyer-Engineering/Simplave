"use client";

import { Bookmark, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useT } from "@/i18n/useT";
import type { PlusAnalyticsViewFilters } from "@/lib/finance/receivables-plus-analytics";
import type { OpenItemsCanonicalQuery, ReceivablesSavedViewSurface } from "@/lib/finance/receivables-saved-views";
import {
  createReceivablesSavedView,
  deleteReceivablesSavedView,
  getReceivablesSavedViewQuery,
  setDefaultReceivablesSavedView,
  type ReceivablesSavedViewRowDTO,
} from "@/app/(main)/dashboard/finance/_actions/receivables-saved-views";

type Props = {
  surface: ReceivablesSavedViewSurface;
  basePath: string;
  initialViews: ReceivablesSavedViewRowDTO[];
  currentPlusFilters?: PlusAnalyticsViewFilters;
  currentOpenFilters?: OpenItemsCanonicalQuery;
  /** `banner` = grüne Infobox im Seiteninhalt; `header` = kompakte Icons im Shell-Header. */
  placement?: "banner" | "header";
};

function savedViewErrorMessage(
  t: (key: string, vars?: Record<string, string>) => string,
  code: string
): string {
  switch (code) {
    case "unauthorized":
      return t("api.errors.unauthorized");
    case "forbidden":
      return t("api.errors.forbidden");
    case "no_tenant":
      return t("api.errors.forbidden");
    case "invalid_name":
      return t("financeReceivablesSavedViews.errorInvalidName");
    case "invalid_id":
      return t("financeReceivablesSavedViews.errorInvalidId");
    case "not_found":
      return t("financeReceivablesSavedViews.errorNotFound");
    case "unknown":
      return t("financeReceivablesSavedViews.errorUnknown");
    default:
      return code.length > 0 && code.length < 220 ? code : t("financeReceivablesSavedViews.errorUnknown");
  }
}

function ReceivablesSavedViewsHeaderActions({
  surface,
  basePath,
  views,
  setViews,
  currentPlusFilters,
  currentOpenFilters,
}: {
  surface: ReceivablesSavedViewSurface;
  basePath: string;
  views: ReceivablesSavedViewRowDTO[];
  setViews: React.Dispatch<React.SetStateAction<ReceivablesSavedViewRowDTO[]>>;
  currentPlusFilters?: PlusAnalyticsViewFilters;
  currentOpenFilters?: OpenItemsCanonicalQuery;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [saving, setSaving] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [viewsOpen, setViewsOpen] = useState(false);
  const [saveName, setSaveName] = useState("");

  const applyView = useCallback(
    (id: string) => {
      startTransition(async () => {
        const res = await getReceivablesSavedViewQuery(id);
        if (res.error || res.query === undefined) {
          window.alert(
            res.error ? savedViewErrorMessage(t, res.error) : t("financeReceivablesSavedViews.loadError")
          );
          return;
        }
        const url = res.query ? `${basePath}?${res.query}` : basePath;
        setViewsOpen(false);
        router.push(url);
      });
    },
    [basePath, router, t]
  );

  const onSave = useCallback(async () => {
    const name = saveName.trim();
    if (!name) return;
    setSaving(true);
    try {
      const filters =
        surface === "plus_analytics"
          ? (currentPlusFilters ?? {})
          : (currentOpenFilters ?? {});
      const res = await createReceivablesSavedView({ surface, name, filters });
      if (res.error) {
        window.alert(`${t("financeReceivablesSavedViews.saveError")}: ${savedViewErrorMessage(t, res.error)}`);
        return;
      }
      setSaveOpen(false);
      setSaveName("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }, [currentOpenFilters, currentPlusFilters, saveName, surface, router, t]);

  const onDelete = useCallback(
    (id: string, name: string) => {
      if (!window.confirm(t("financeReceivablesSavedViews.deleteConfirm", { name }))) return;
      startTransition(async () => {
        const res = await deleteReceivablesSavedView(id);
        if (res.error) {
          window.alert(`${t("financeReceivablesSavedViews.deleteError")}: ${savedViewErrorMessage(t, res.error)}`);
          return;
        }
        setViews((v) => v.filter((x) => x.id !== id));
        router.refresh();
      });
    },
    [router, setViews, t]
  );

  const onToggleDefault = useCallback(
    (id: string, isDefault: boolean) => {
      startTransition(async () => {
        const res = await setDefaultReceivablesSavedView({ id: isDefault ? null : id, surface });
        if (res.error) {
          window.alert(savedViewErrorMessage(t, res.error));
          return;
        }
        setViews((prev) =>
          prev.map((v) => ({
            ...v,
            isDefault: !isDefault && v.id === id,
          }))
        );
        router.refresh();
      });
    },
    [surface, router, setViews, t]
  );

  const viewsTitle = t("financeReceivablesSavedViews.title");
  const saveLabel = t("financeReceivablesSavedViews.saveButton");

  return (
    <>
      <Popover open={viewsOpen} onOpenChange={setViewsOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
              aria-label={viewsTitle}
            />
          }
        >
          <Bookmark className="size-3.5" aria-hidden />
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 gap-2">
          <PopoverHeader>
            <PopoverTitle>{viewsTitle}</PopoverTitle>
          </PopoverHeader>
          {views.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("financeReceivablesSavedViews.empty")}</p>
          ) : (
            <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
              {views.map((v) => (
                <li
                  key={v.id}
                  className="flex items-center gap-1 rounded-[5px] border border-border/60 bg-muted/30 px-2 py-1"
                >
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => applyView(v.id)}
                    className="min-w-0 flex-1 truncate text-left text-xs font-medium hover:underline disabled:opacity-50"
                  >
                    {v.name}
                    {v.isDefault ? ` · ${t("financeReceivablesSavedViews.defaultBadge")}` : ""}
                  </button>
                  <button
                    type="button"
                    title={
                      v.isDefault
                        ? t("financeReceivablesSavedViews.clearDefault")
                        : t("financeReceivablesSavedViews.setDefault")
                    }
                    aria-label={
                      v.isDefault
                        ? t("financeReceivablesSavedViews.ariaClearDefault")
                        : t("financeReceivablesSavedViews.ariaSetDefault")
                    }
                    onClick={() => onToggleDefault(v.id, v.isDefault)}
                    className="shrink-0 text-[10px] text-muted-foreground hover:text-foreground"
                  >
                    {v.isDefault ? "◆" : "◇"}
                  </button>
                  <button
                    type="button"
                    aria-label={t("financeReceivablesSavedViews.ariaDeleteView", { name: v.name })}
                    onClick={() => onDelete(v.id, v.name)}
                    className="shrink-0 text-[10px] text-[var(--status-bad-fg)] hover:underline"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </PopoverContent>
      </Popover>

      <Popover
        open={saveOpen}
        onOpenChange={(open) => {
          setSaveOpen(open);
          if (!open) setSaveName("");
        }}
      >
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
                    aria-label={saveLabel}
                  />
                }
              />
            }
          >
            <Save className="size-3.5" aria-hidden />
          </TooltipTrigger>
          <TooltipContent side="bottom">{saveLabel}</TooltipContent>
        </Tooltip>
        <PopoverContent align="end" className="w-72 gap-2">
          <PopoverHeader>
            <PopoverTitle>{saveLabel}</PopoverTitle>
          </PopoverHeader>
          <div className="min-w-0">
            <label className="block text-[10px] text-muted-foreground">
              {t("financeReceivablesSavedViews.savePlaceholder")}
            </label>
            <input
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              className="mt-0.5 h-8 w-full rounded-[5px] border border-input px-2 text-sm dark:bg-gray-900"
              maxLength={120}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="success"
              size="sm"
              disabled={saving || !saveName.trim()}
              onClick={() => void onSave()}
            >
              {t("financeReceivablesSavedViews.saveSubmit")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setSaveOpen(false)}>
              {t("financeReceivablesSavedViews.saveCancel")}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}

export function ReceivablesSavedViewsBar(props: Props) {
  const {
    surface,
    basePath,
    initialViews,
    currentPlusFilters,
    currentOpenFilters,
    placement = "banner",
  } = props;
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [views, setViews] = useState(initialViews);
  const [saving, setSaving] = useState(false);
  const [showSave, setShowSave] = useState(false);
  const [saveName, setSaveName] = useState("");

  useEffect(() => {
    setViews(initialViews);
  }, [initialViews]);

  const applyView = useCallback(
    (id: string) => {
      startTransition(async () => {
        const res = await getReceivablesSavedViewQuery(id);
        if (res.error || res.query === undefined) {
          window.alert(
            res.error ? savedViewErrorMessage(t, res.error) : t("financeReceivablesSavedViews.loadError")
          );
          return;
        }
        const url = res.query ? `${basePath}?${res.query}` : basePath;
        router.push(url);
      });
    },
    [basePath, router, t]
  );

  const onSave = useCallback(async () => {
    const name = saveName.trim();
    if (!name) return;
    setSaving(true);
    try {
      const filters =
        surface === "plus_analytics"
          ? (currentPlusFilters ?? {})
          : (currentOpenFilters ?? {});
      const res = await createReceivablesSavedView({ surface, name, filters });
      if (res.error) {
        window.alert(`${t("financeReceivablesSavedViews.saveError")}: ${savedViewErrorMessage(t, res.error)}`);
        return;
      }
      setShowSave(false);
      setSaveName("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }, [currentOpenFilters, currentPlusFilters, saveName, surface, router, t]);

  const onDelete = useCallback(
    (id: string, name: string) => {
      if (!window.confirm(t("financeReceivablesSavedViews.deleteConfirm", { name }))) return;
      startTransition(async () => {
        const res = await deleteReceivablesSavedView(id);
        if (res.error) {
          window.alert(`${t("financeReceivablesSavedViews.deleteError")}: ${savedViewErrorMessage(t, res.error)}`);
          return;
        }
        setViews((v) => v.filter((x) => x.id !== id));
        router.refresh();
      });
    },
    [router, t]
  );

  const onToggleDefault = useCallback(
    (id: string, isDefault: boolean) => {
      startTransition(async () => {
        const res = await setDefaultReceivablesSavedView({ id: isDefault ? null : id, surface });
        if (res.error) {
          window.alert(savedViewErrorMessage(t, res.error));
          return;
        }
        setViews((prev) =>
          prev.map((v) => ({
            ...v,
            isDefault: !isDefault && v.id === id,
          }))
        );
        router.refresh();
      });
    },
    [surface, router, t]
  );

  if (placement === "header") {
    return (
      <ReceivablesSavedViewsHeaderActions
        surface={surface}
        basePath={basePath}
        views={views}
        setViews={setViews}
        currentPlusFilters={currentPlusFilters}
        currentOpenFilters={currentOpenFilters}
      />
    );
  }

  return (
    <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--status-ok-fg)]">
            {t("financeReceivablesSavedViews.title")}
          </h3>
          <p className="text-xs text-[var(--status-ok-fg)]/90">{t("financeReceivablesSavedViews.hint")}</p>
        </div>
        <span className="ui-status ui-status--ok">
          {t("financeReceivablesSavedViews.plusAssistBadge")}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setShowSave(true)}
          className="ui-status ui-status--ok"
        >
          {t("financeReceivablesSavedViews.saveButton")}
        </button>
        {views.length === 0 ? (
          <span className="text-xs text-[var(--shell-text-secondary)]">{t("financeReceivablesSavedViews.empty")}</span>
        ) : (
          views.map((v) => (
            <div key={v.id} className="flex items-center gap-1 rounded-full border border-[var(--status-ok-border)] bg-white px-2 py-0.5 dark:bg-[var(--status-ok)]/40">
              <button
                type="button"
                disabled={pending}
                onClick={() => applyView(v.id)}
                className="text-xs font-medium text-[var(--status-ok-fg)] hover:underline disabled:opacity-50"
              >
                {v.name}
                {v.isDefault ? ` · ${t("financeReceivablesSavedViews.defaultBadge")}` : ""}
              </button>
              <button
                type="button"
                title={
                  v.isDefault
                    ? t("financeReceivablesSavedViews.clearDefault")
                    : t("financeReceivablesSavedViews.setDefault")
                }
                aria-label={
                  v.isDefault
                    ? t("financeReceivablesSavedViews.ariaClearDefault")
                    : t("financeReceivablesSavedViews.ariaSetDefault")
                }
                onClick={() => onToggleDefault(v.id, v.isDefault)}
                className="text-[10px] text-[var(--status-ok-fg)] hover:text-[var(--status-ok-fg)]"
              >
                {v.isDefault ? "◆" : "◇"}
              </button>
              <button
                type="button"
                aria-label={t("financeReceivablesSavedViews.ariaDeleteView", { name: v.name })}
                onClick={() => onDelete(v.id, v.name)}
                className="text-[10px] text-[var(--status-bad-fg)] hover:underline"
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>

      {showSave && (
        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-[5px] border border-[var(--status-ok-border)] bg-white p-2 dark:bg-[var(--status-ok)]/30">
          <div className="min-w-[12rem] flex-1">
            <label className="block text-[10px] text-[var(--shell-text-muted)]">
              {t("financeReceivablesSavedViews.savePlaceholder")}
            </label>
            <input
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              className="mt-0.5 h-8 w-full rounded-[5px] border border-input px-2 text-sm dark:bg-gray-900"
              maxLength={120}
            />
          </div>
          <Button
            type="button"
            variant="success"
            size="sm"
            disabled={saving || !saveName.trim()}
            onClick={() => void onSave()}
          >
            {t("financeReceivablesSavedViews.saveSubmit")}
          </Button>
          <button
            type="button"
            onClick={() => { setShowSave(false); setSaveName(""); }}
            className="h-8 rounded-[5px] border border-input px-3 text-xs"
          >
            {t("financeReceivablesSavedViews.saveCancel")}
          </button>
        </div>
      )}
    </div>
  );
}
