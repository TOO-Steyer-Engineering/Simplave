"use client";

import { createPortal } from "react-dom";
import { Archive, CheckCheck, XIcon } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CloseButton } from "@/components/ui/close-button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAiChatShellBounds } from "@/lib/ai/use-ai-chat-shell-bounds";
import { useT } from "@/i18n/useT";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";
import { cn } from "@/lib/utils";

/** Shared toast-card chrome (aligned with `toast.tsx` Toast root). */
export const notificationToastCardClass =
  "rounded-[5px] border bg-popover text-popover-foreground shadow-none";

const CATEGORY_COLORS: Record<string, string> = {
  INFO: "bg-[var(--theme-badge-soft-bg)] text-[var(--theme-badge-soft-text)]",
  WARNING:
    "ui-status ui-status--warn",
  ACTION:
    "ui-status ui-status--warn",
  APPROVAL:
    "bg-[var(--theme-tint)] text-[var(--theme-ink)] dark:bg-[color-mix(in_srgb,#a855f7_16%,var(--shell-muted-bg))] dark:text-[color-mix(in_srgb,#d8b4fe_88%,var(--shell-text-primary))]",
  SUPPORT:
    "bg-[var(--theme-tint)] text-[var(--theme-ink)] dark:bg-[color-mix(in_srgb,#0ea5e9_16%,var(--shell-muted-bg))] dark:text-[color-mix(in_srgb,#7dd3fc_88%,var(--shell-text-primary))]",
};

export type NotificationHistoryItem = {
  id: string;
  category: string;
  categoryLabel: string;
  title: string;
  body: string | null;
  link: string | null;
  source_type: string | null;
  source_id: string | null;
  is_read: boolean;
  created_at: string;
  tenantLabel: string | null;
};

export type NotificationHistoryStackProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  active: NotificationHistoryItem[];
  archived: NotificationHistoryItem[];
  loading?: boolean;
  formatDateTime: (iso: string) => string;
  onArchive: (id: string) => void;
  onDelete: (id: string) => void;
  onMarkAllRead: () => void;
  onArchiveAllRead: () => void;
  onSelectChat: (item: NotificationHistoryItem) => void;
  onSelectLink: (item: NotificationHistoryItem, event: React.MouseEvent) => void;
};

export function NotificationHistoryStack({
  open,
  onOpenChange,
  title: titleProp,
  active,
  archived,
  loading = false,
  formatDateTime,
  onArchive,
  onDelete,
  onMarkAllRead,
  onArchiveAllRead,
  onSelectChat,
  onSelectLink,
}: NotificationHistoryStackProps) {
  const t = useT();
  const isMobile = useIsMobile();
  const bounds = useAiChatShellBounds(open && isMobile);
  const title = titleProp ?? t("dashboard.notifications.title");

  const unreadInList = active.filter((n) => !n.is_read).length;
  const readActiveCount = active.filter((n) => n.is_read).length;

  function renderCard(
    n: NotificationHistoryItem,
    opts: {
      archived?: boolean;
      onDismiss?: () => void;
    },
  ) {
    const dismissLabel = opts.archived
      ? t("dashboard.notifications.deletePermanent")
      : t("dashboard.notifications.archive");

    return (
      <div
        key={n.id}
        className={cn(
          notificationToastCardClass,
          "px-4 py-3 text-sm",
          opts.archived
            ? "bg-muted/40 opacity-90 shadow-sm"
            : n.is_read
              ? ""
              : "ui-surface-brand-tint",
        )}
      >
        <div className="flex items-start gap-2">
          <span
            className={`mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium ${
              CATEGORY_COLORS[n.category] ?? "bg-muted text-muted-foreground"
            }`}
          >
            {n.categoryLabel}
          </span>
          {n.tenantLabel ? (
            <Badge variant="secondary" className="mt-0.5 max-w-[9rem] truncate" title={n.tenantLabel}>
              {n.tenantLabel}
            </Badge>
          ) : null}
          <div className="min-w-0 flex-1">
            {!opts.archived &&
            n.source_type === NOTIFICATION_SOURCE.CHAT_MESSAGE &&
            n.source_id ? (
              <button
                type="button"
                className="block w-full truncate text-left font-semibold text-foreground hover:underline"
                onClick={() => onSelectChat(n)}
              >
                {n.title}
              </button>
            ) : !opts.archived && n.link ? (
              <Link
                href={n.link}
                className="block truncate font-semibold text-foreground hover:underline"
                onClick={(event) => onSelectLink(n, event)}
              >
                {n.title}
              </Link>
            ) : (
              <div className="break-words font-semibold text-foreground">{n.title}</div>
            )}
            {n.body ? (
              <div className="mt-0.5 break-words text-xs text-muted-foreground">{n.body}</div>
            ) : null}
            <div className="mt-1 text-xs text-muted-foreground">{formatDateTime(n.created_at)}</div>
          </div>
          {opts.onDismiss ? (
            <Button
              variant="ghost"
              size="icon-sm"
              type="button"
              className="shrink-0"
              title={dismissLabel}
              aria-label={dismissLabel}
              onClick={opts.onDismiss}
            >
              <XIcon aria-hidden />
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  const toolbar =
    unreadInList > 0 || readActiveCount > 0 ? (
      <div className="flex flex-row flex-nowrap items-center gap-2">
        {readActiveCount > 0 ? (
          <Button
            variant="outline"
            size="sm"
            type="button"
            className="min-w-0 flex-1"
            title={t("dashboard.notifications.archiveAllRead")}
            aria-label={t("dashboard.notifications.archiveAllRead")}
            onClick={() => onArchiveAllRead()}
            disabled={loading}
          >
            <Archive data-icon="inline-start" aria-hidden />
            {t("dashboard.notifications.archiveAllReadShort")}
          </Button>
        ) : null}
        {unreadInList > 0 ? (
          <Button
            variant="outline"
            size="sm"
            type="button"
            className="min-w-0 flex-1"
            title={t("dashboard.notifications.markAllRead")}
            aria-label={t("dashboard.notifications.markAllRead")}
            onClick={() => onMarkAllRead()}
            disabled={loading}
          >
            <CheckCheck data-icon="inline-start" aria-hidden />
            {t("dashboard.notifications.markAllReadShort")}
          </Button>
        ) : null}
      </div>
    ) : null;

  const lists = (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-2 py-2">
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-1.5">
        {active.length === 0 ? (
          <div
            className={cn(
              notificationToastCardClass,
              "px-4 py-8 text-center text-sm text-muted-foreground shadow-sm",
            )}
          >
            {t("dashboard.notifications.none")}
          </div>
        ) : (
          active.map((n) =>
            renderCard(n, {
              onDismiss: () => onArchive(n.id),
            }),
          )
        )}
      </div>

      <div className="flex max-h-[40%] min-h-0 shrink-0 flex-col gap-2 overflow-hidden border-t border-border pt-3">
        <div className="shrink-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t("dashboard.notifications.archivedTitle")}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-1.5">
          {archived.length === 0 ? (
            <div
              className={cn(
                notificationToastCardClass,
                "bg-muted/30 px-4 py-3 text-center text-xs text-muted-foreground shadow-sm",
              )}
            >
              {t("dashboard.notifications.noneArchived")}
            </div>
          ) : (
            archived.map((n) =>
              renderCard(n, {
                archived: true,
                onDismiss: () => onDelete(n.id),
              }),
            )
          )}
        </div>
      </div>
    </div>
  );

  if (isMobile) {
    if (!open) return null;
    return createPortal(
      <div
        data-mobile-app-window
        data-slot="notification-history"
        role="region"
        aria-label={title}
        className="fixed z-50 flex flex-col bg-[var(--shell-main-bg)]"
        style={{
          top: bounds.top,
          left: bounds.left,
          width: Math.max(bounds.width, 320),
          height: Math.max(bounds.height, 320),
        }}
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2">
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</h2>
          <CloseButton aria-label={t("common.close")} onClick={() => onOpenChange(false)} />
        </div>
        {toolbar ? <div className="shrink-0 border-b border-border px-3 py-2">{toolbar}</div> : null}
        {lists}
      </div>,
      document.body,
    );
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next === true);
      }}
    >
      <SheetContent
        side="right"
        fit="full"
        showCloseButton
        data-slot="notification-history"
        role="region"
        aria-label={title}
        className="gap-0 p-0 sm:max-w-sm"
      >
        <SheetHeader className="shrink-0 border-b border-border">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription className="sr-only">{title}</SheetDescription>
          {toolbar}
        </SheetHeader>
        {lists}
      </SheetContent>
    </Sheet>
  );
}
