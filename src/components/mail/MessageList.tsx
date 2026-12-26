"use client";

import { MailListFilterPopover } from "./MailListFilterPopover";
import type { MailMessageListFilter } from "@/lib/mail/mail-query-keys";
import { Flag, Paperclip } from "lucide-react";

import { useI18n } from "@/i18n/I18nProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import type { MailAccount, MailFolder, MailMessageListItem, MailTag } from "@/lib/mail/types";
import { accountOriginColor, accountOriginLabel } from "@/lib/mail/unified-mailbox";
import { startMailReply } from "@/lib/mail/start-reply";
import { useMailMessageContextActions } from "@/lib/mail/use-mail-message-context-actions";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ListSkeleton } from "@/components/ui/loading-skeletons";
import { cn } from "@/lib/utils";

import { buildTaskDescription } from "./MessageView";
import { MailTagBadges } from "./MailTagBadges";
import type { MailTaskContext } from "./MailTaskDialog";
import type { ComposePrefill } from "./ComposeDialog";

/** Mittlere Spalte: Suche + Filter-Chips (inkl. Tags) + Nachrichtenliste. */

type ListFilter = MailMessageListFilter;

function formatListDate(value: string | null, locale: string): string {
  if (!value) return "";
  const date = new Date(value);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  return sameDay
    ? date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "2-digit" });
}

/**
 * Eine Nachrichtenzeile inkl. Rechtsklick-Kontextmenü. Eigene Komponente,
 * weil `useMailMessageContextActions` ein Hook ist — der darf nicht direkt
 * in der `.map()`-Callback von `MessageList` aufgerufen werden.
 */
function MessageListRow({
  message,
  folders,
  tags,
  taskContext,
  selectedMessageId,
  showAccountOrigin = false,
  accounts = [],
  locale,
  onSelect,
  onPatch,
  onDelete,
  onCompose,
  onCreateTask,
}: {
  message: MailMessageListItem;
  folders: MailFolder[];
  tags: MailTag[];
  taskContext: MailTaskContext | null;
  selectedMessageId: string | null;
  showAccountOrigin?: boolean;
  accounts?: MailAccount[];
  locale: string;
  onSelect: (message: MailMessageListItem) => void;
  onPatch: (messageId: string, body: Record<string, unknown>) => Promise<void>;
  onDelete: (messageId: string) => Promise<void>;
  onCompose: (prefill: ComposePrefill) => void;
  onCreateTask: (messageId: string, defaultTitle: string, defaultDescription: string) => void;
}) {
  const { t } = useI18n();
  const isMobile = useIsMobile();

  // Nur Mail-Ordner — Kalender/Kontakte sind keine gültigen Verschiebeziele
  // (deckt sich mit dem Filter in MailboxNav).
  const moveFolders = folders.filter(
    (f) => f.role !== "calendar" && f.role !== "contacts" && f.account_id === message.account_id,
  );

  const actions = useMailMessageContextActions({
    message,
    folders: moveFolders,
    tags,
    hasTaskContext: taskContext !== null,
    t,
    onReply: (mode) => {
      void startMailReply(message.id, mode).then((prefill) => {
        if (prefill) onCompose(prefill);
      });
    },
    onPatch: (body) => void onPatch(message.id, body),
    onMove: (targetFolderId) => void onPatch(message.id, { targetFolderId }),
    onToggleTag: (tagName) => {
      const current = message.categories ?? [];
      const next = current.includes(tagName)
        ? current.filter((entry) => entry !== tagName)
        : [...current, tagName];
      void onPatch(message.id, { categories: next });
    },
    onCreateTask: () =>
      onCreateTask(
        message.id,
        message.subject || t("mail.task.fallbackTitle"),
        buildTaskDescription(message, t),
      ),
    onDelete: () => {
      if (window.confirm(t("mail.deleteConfirm"))) void onDelete(message.id);
    },
  });

  const originAccount = showAccountOrigin
    ? accounts.find((account) => account.id === message.account_id)
    : undefined;
  const originLabel = accountOriginLabel(originAccount?.email_address);
  const isOutbound = message.direction === "outbound";
  const counterpart = isOutbound
    ? message.subject
    : (message.from_name ?? message.from_address ?? "");

  return (
    <li>
      <AppContextMenuSurface
        actions={actions}
        swipeOpensMenu
        render={
          <button
            type="button"
            onClick={() => onSelect(message)}
            className={cn(
              "block w-full px-3 text-left hover:bg-accent/60",
              isMobile ? "py-1.5" : "py-2",
              selectedMessageId === message.id && "bg-accent",
            )}
          />
        }
      >
        <div className="flex items-baseline justify-between gap-2">
          <span
            className={cn(
              "truncate text-sm",
              !message.is_read && !isOutbound && "font-semibold",
            )}
          >
            {isOutbound ? (message.from_name ?? message.from_address ?? "") : counterpart}
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
            {originLabel ? (
              <span
                className="inline-flex max-w-[9rem] items-center gap-1 truncate text-[10px]"
                title={originAccount?.email_address || undefined}
              >
                <span
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: accountOriginColor(message.account_id) }}
                  aria-hidden="true"
                />
                <span className="truncate">{originLabel}</span>
              </span>
            ) : null}
            {formatListDate(message.received_at ?? message.sent_at, locale)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={cn(
              "truncate text-sm",
              !message.is_read && !isOutbound ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {message.subject || "—"}
          </span>
          {message.is_flagged ? (
            <Flag className="size-3.5 shrink-0 text-[var(--status-warn)]" strokeWidth={1.5} aria-hidden="true" />
          ) : null}
          {message.has_attachments ? (
            <Paperclip className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
          ) : null}
          {message.send_status === "failed" ? (
            <Badge variant="destructive" className="h-4 px-1 text-[10px]">
              {t("mail.sendFailed")}
            </Badge>
          ) : null}
        </div>
        {message.snippet ? (
          <p className="truncate text-xs leading-snug text-muted-foreground">{message.snippet}</p>
        ) : null}
        {isMobile ? null : (
          <MailTagBadges names={message.categories ?? []} tags={tags} className="mt-1" />
        )}
      </AppContextMenuSurface>
    </li>
  );
}

export function MessageList({
  messages,
  loading,
  hasMore = false,
  folder,
  folders,
  unifiedInbox = null,
  tags,
  taskContext,
  selectedMessageId,
  showAccountOrigin = false,
  accounts = [],
  search,
  filter,
  onSearchChange,
  onFilterChange,
  onLoadMore,
  onSelect,
  onPatch,
  onDelete,
  onCompose,
  onCreateTask,
}: {
  messages: MailMessageListItem[];
  loading: boolean;
  hasMore?: boolean;
  folder: MailFolder | null;
  folders: MailFolder[];
  unifiedInbox?: { active: boolean; unread: number; onOpen: () => void } | null;
  tags: MailTag[];
  taskContext: MailTaskContext | null;
  selectedMessageId: string | null;
  showAccountOrigin?: boolean;
  accounts?: MailAccount[];
  search: string;
  filter: ListFilter;
  onSearchChange: (value: string) => void;
  onFilterChange: (value: ListFilter) => void;
  onLoadMore?: () => void;
  onSelect: (message: MailMessageListItem) => void;
  onPatch: (messageId: string, body: Record<string, unknown>) => Promise<void>;
  onDelete: (messageId: string) => Promise<void>;
  onCompose: (prefill: ComposePrefill) => void;
  onCreateTask: (messageId: string, defaultTitle: string, defaultDescription: string) => void;
}) {
  const { t, locale } = useI18n();
  const isMobile = useIsMobile();

  const chipClass = (active: boolean) =>
    cn(
      "rounded-[5px] border px-2.5 transition-colors",
      isMobile ? "h-7 shrink-0 whitespace-nowrap px-2.5 text-xs" : "py-0.5 text-xs",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border text-muted-foreground hover:bg-accent",
    );

  const chip = (key: "unread" | "flagged" | "unassigned", label: string) => (
    <button
      type="button"
      onClick={() => onFilterChange({ ...filter, [key]: !filter[key] || undefined })}
      className={chipClass(Boolean(filter[key]))}
    >
      {label}
    </button>
  );

  const activeChips: Array<{ key: string; label: string; clear: () => void }> = [];
  if (filter.customer) {
    activeChips.push({ key: "customer", label: filter.customer.label, clear: () => onFilterChange({ ...filter, customer: undefined }) });
  }
  if (filter.order) {
    activeChips.push({ key: "order", label: filter.order.label, clear: () => onFilterChange({ ...filter, order: undefined }) });
  }
  if (filter.party?.trim()) {
    activeChips.push({ key: "party", label: filter.party.trim(), clear: () => onFilterChange({ ...filter, party: undefined }) });
  }
  if (filter.sinceDays) {
    activeChips.push({
      key: "since",
      label: t("mail.listFilter.sinceDays", { days: filter.sinceDays }),
      clear: () => onFilterChange({ ...filter, sinceDays: undefined }),
    });
  }

  const listBody = (
    <>
      {loading && messages.length === 0 ? (
        <ListSkeleton rows={8} />
      ) : messages.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">{t("mail.noMessages")}</p>
      ) : (
        <ul className="divide-y">
          {messages.map((message) => (
            <MessageListRow
              key={message.id}
              message={message}
              folders={folders}
              tags={tags}
              taskContext={taskContext}
              selectedMessageId={selectedMessageId}
              showAccountOrigin={showAccountOrigin}
              accounts={accounts}
              locale={locale}
              onSelect={onSelect}
              onPatch={onPatch}
              onDelete={onDelete}
              onCompose={onCompose}
              onCreateTask={onCreateTask}
            />
          ))}
        </ul>
      )}
      {hasMore ? (
        <div className="p-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => onLoadMore?.()}
            className={`w-full rounded-[5px] border px-3 text-sm text-muted-foreground hover:bg-accent disabled:opacity-50 ${isMobile ? "h-8 min-h-8" : "py-2"}`}
          >
            {loading ? t("mail.loadingMore") : t("mail.loadMore")}
          </button>
        </div>
      ) : null}
    </>
  );

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      <div className={cn("shrink-0 border-b", isMobile ? "space-y-1 p-1.5" : "space-y-2 p-2 sm:p-3")}>
        {unifiedInbox ? (
          <button
            type="button"
            onClick={unifiedInbox.onOpen}
            className={cn(
              "flex w-full items-center justify-between gap-2 rounded-md px-2 text-left text-sm hover:bg-accent",
              isMobile ? "min-h-8" : "py-1.5",
              unifiedInbox.active && "bg-accent font-medium",
            )}
          >
            <span className="min-w-0 truncate">{t("mail.unifiedInbox")}</span>
            {unifiedInbox.unread > 0 ? (
              <Badge variant="default" className="h-5 shrink-0 px-1.5 text-[11px] font-semibold tabular-nums">
                {unifiedInbox.unread}
              </Badge>
            ) : null}
          </button>
        ) : null}
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t("mail.search")}
          className={isMobile ? "h-8 min-h-8 text-[16px]" : "h-8"}
        />
        <div
          data-testid="mail-filter-chips"
          className={isMobile ? "flex flex-nowrap gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5" : "flex flex-wrap gap-1.5"}
        >
          {chip("unread", t("mail.filterUnread"))}
          {chip("flagged", t("mail.filterFlagged"))}
          {chip("unassigned", t("mail.filterUnassigned"))}
          <button
            type="button"
            onClick={() => onFilterChange({ ...filter, attachments: !filter.attachments || undefined })}
            className={chipClass(Boolean(filter.attachments))}
            data-mail-filter-attachments
          >
            {t("mail.listFilter.attachments")}
          </button>
          {activeChips.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.clear}
              className={cn(chipClass(true), "inline-flex max-w-[14rem] items-center gap-1")}
              title={t("mail.listFilter.remove")}
              data-mail-filter-chip={item.key}
            >
              <span className="min-w-0 truncate">{item.label}</span>
              <span aria-hidden>×</span>
            </button>
          ))}
          <MailListFilterPopover filter={filter} onApply={onFilterChange} buttonClassName={chipClass(false)} />
          {tags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() =>
                onFilterChange({ ...filter, tag: filter.tag === tag.name ? undefined : tag.name })
              }
              className={chipClass(filter.tag === tag.name)}
            >
              {tag.name}
            </button>
          ))}
          <select
            aria-label={t("mail.listFilter.sort")}
            value={filter.sort ?? "newest"}
            onChange={(e) =>
              onFilterChange({ ...filter, sort: e.target.value === "newest" ? undefined : (e.target.value as "oldest" | "sender") })
            }
            className={cn(chipClass(Boolean(filter.sort)), "ml-auto bg-transparent pr-1")}
            data-mail-sort
          >
            <option value="newest">{t("mail.listFilter.sortNewest")}</option>
            <option value="oldest">{t("mail.listFilter.sortOldest")}</option>
            <option value="sender">{t("mail.listFilter.sortSender")}</option>
          </select>
        </div>
      </div>
      <ScrollArea className="min-h-0 flex-1">{listBody}</ScrollArea>
      {folder ? (
        <div className="border-t px-3 py-1.5 text-xs text-muted-foreground">
          {messages.length} · {folder.name}
        </div>
      ) : null}
    </div>
  );
}
