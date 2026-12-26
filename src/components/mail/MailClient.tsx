"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { appToast } from "@/lib/ui/app-toast";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MOBILE_OVERLAY_CHROME_HEADER_CLASS } from "@/lib/ui/mobile-viewport";
import { SIDEBAR_SHEET_WIDTH } from "@/components/ui/sidebar";
import { useElementWidthBelow, useIsMobile, useMaxWidth } from "@/hooks/use-mobile";
import { MOBILE_CHROME_ICON_CLASS } from "@/lib/ui/mobile-tap";
import { useLockShellScroll } from "@/lib/ui/use-lock-shell-scroll";

import { useI18n } from "@/i18n/I18nProvider";
import type {
  MailAccount,
  MailFolder,
  MailMessageDetail,
  MailMessageListItem,
  MailTag,
  MailTagColor,
} from "@/lib/mail/types";
import {
  MAIL_LIST_PAGE_SIZE,
  actOnUnsentMessage,
  createMailTag,
  deleteMailMessage,
  deleteMailTag,
  fetchMailMessageFolderId,
  fetchMailMessagesPage,
  fetchMailFolders,
  fetchMailTags,
  fetchUnsentMessages,
  markMailFolderRead,
  patchMailMessage,
  syncMailAccountNow,
  type MailMessagesPage,
} from "@/lib/mail/mail-api.client";
import { mailKeys, type MailMessageListFilter } from "@/lib/mail/mail-query-keys";
import { LIVE_NOTIFICATION_SYNC_EVENT } from "@/lib/notifications/live-notification-diff";
import { mergeStickyUnreadList } from "@/lib/mail/sticky-unread";
import { folderUnreadDelta, nextFolderUnreadCount } from "@/lib/mail/folder-unread";
import { findMailListItem, omitMessageFromMailPages } from "@/lib/mail/optimistic-list";
import { buildMailViewHref, replaceMailViewUrl } from "@/lib/mail/mail-view-href";
import { parseUnifiedFolderId, unifiedFolderId } from "@/lib/mail/unified-mailbox";
import { isUnsentFolder, UNSENT_FOLDER_ID } from "@/lib/mail/unsent-folder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { ComposeDialog, type ComposePrefill } from "./ComposeDialog";
import { MailboxNav } from "./MailboxNav";
import { MessageList } from "./MessageList";
import { MessageView } from "./MessageView";
import { UnsentBanner, UnsentMessageList } from "./UnsentMail";
import { MailTaskDialog, type MailTaskContext } from "./MailTaskDialog";
import { Menu01 } from "@/components/icons/duotone";

/** Mindestbreiten — nur Pixel, damit Resizable-Panels nicht unter Inhalt ziehbar sind. */
const MAIL_NAV_MIN_PX = 240;
const MAIL_LIST_MIN_PX = 300;
const MAIL_DETAIL_MIN_PX = 320;
const MAIL_NAV_COLLAPSED_PX = 8;
const MAIL_LIST_POLL_MS = 30_000;

/**
 * Mail-Client. Desktop: Drei-Spalten (Ordner | Liste | Lesebereich).
 * Handy (Master-Detail, Gmail-Style): nur die Liste; Klick auf eine E-Mail
 * öffnet die Vorschau als Vollbild mit Zurück-Button; Ordner-Navigation im Sheet.
 * Daten über TanStack Query (/api/mail/*) — Initialdaten (Konten/Ordner/Tags) vom RSC.
 */

export function MailClient({
  tenantId,
  initialAccounts,
  initialFolders,
  initialTags,
  taskContext,
  initialMessageId,
  initialFolderId = null,
  initialSearch = "",
  initialFilter = {},
  hasUnassignedAccounts = false,
}: {
  tenantId: string;
  initialAccounts: MailAccount[];
  initialFolders: MailFolder[];
  initialTags: MailTag[];
  /** null, wenn der Aufgabenkontext nicht geladen werden konnte */
  taskContext: MailTaskContext | null;
  /** Deep-Link aus einer Aufgabe: ?message=<id> */
  initialMessageId: string | null;
  initialFolderId?: string | null;
  initialSearch?: string;
  initialFilter?: MailMessageListFilter;
  /** Manage sieht Konten, Use-Liste ist leer (Cutover ohne Zuordnung). */
  hasUnassignedAccounts?: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const narrowViewport = useMaxWidth(1440);
  const mailShellRef = useRef<HTMLDivElement>(null);
  const narrowMailArea = useElementWidthBelow(mailShellRef, 1024);
  const useFolderSheet = !isMobile && (narrowViewport || narrowMailArea);
  useLockShellScroll(true, mailShellRef);

  const accountsQuery = useQuery({
    queryKey: mailKeys.accounts(tenantId),
    queryFn: async () => initialAccounts,
    initialData: initialAccounts,
    staleTime: Infinity,
  });
  const accounts = accountsQuery.data ?? initialAccounts;

  const foldersQuery = useQuery({
    queryKey: mailKeys.folders(tenantId),
    queryFn: fetchMailFolders,
    initialData: initialFolders,
    staleTime: 0,
  });
  const folders = foldersQuery.data ?? initialFolders;

  const tagsQuery = useQuery({
    queryKey: mailKeys.tags(tenantId),
    queryFn: fetchMailTags,
    initialData: initialTags,
  });
  const tags = tagsQuery.data ?? initialTags;

  // „Nicht gesendet“: abgelehnte oder hängende ausgehende Mails (virtueller Ordner).
  const unsentQuery = useQuery({
    queryKey: mailKeys.unsent(tenantId),
    queryFn: fetchUnsentMessages,
    refetchInterval: 60_000,
    staleTime: 15_000,
  });
  const unsentMessages = useMemo(() => unsentQuery.data ?? [], [unsentQuery.data]);

  const defaultFolder = useMemo(
    () => folders.find((f) => f.role === "inbox") ?? folders[0] ?? null,
    [folders],
  );
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(() => {
    if (isUnsentFolder(initialFolderId)) return UNSENT_FOLDER_ID;
    if (initialFolderId && initialFolders.some((folder) => folder.id === initialFolderId)) {
      return initialFolderId;
    }
    const inboxAccounts = new Set(
      initialFolders.filter((folder) => folder.role === "inbox").map((folder) => folder.account_id),
    );
    if (inboxAccounts.size > 1) return unifiedFolderId("inbox");
    return defaultFolder?.id ?? null;
  });
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(initialMessageId);
  const [search, setSearch] = useState(initialSearch);
  const [filter, setFilter] = useState<MailMessageListFilter>(initialFilter);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composePrefill, setComposePrefill] = useState<ComposePrefill | null>(null);
  const [folderSheetOpen, setFolderSheetOpen] = useState(false);
  const [folderPanelCollapsed, setFolderPanelCollapsed] = useState(false);
  const [taskDialogMessage, setTaskDialogMessage] = useState<
    { id: string; title: string; description: string } | null
  >(null);
  const [linksRefreshToken, setLinksRefreshToken] = useState(0);
  const [claimingAccess, setClaimingAccess] = useState(false);
  const [stickyUnread, setStickyUnread] = useState<MailMessageListItem | null>(null);

  const unifiedRole = parseUnifiedFolderId(selectedFolderId);
  const unsentSelected = isUnsentFolder(selectedFolderId);
  const unifiedFolderIds = useMemo(() => {
    if (!unifiedRole) return null;
    return folders
      .filter((folder) => folder.role === unifiedRole)
      .map((folder) => folder.id)
      .sort();
  }, [folders, unifiedRole]);

  const listParams = useMemo(
    () => ({
      folderId: unifiedRole ? null : selectedFolderId,
      folderIds: unifiedFolderIds,
      search,
      filter,
    }),
    [selectedFolderId, unifiedRole, unifiedFolderIds, search, filter],
  );

  const messagesQuery = useInfiniteQuery({
    queryKey: mailKeys.messages(tenantId, listParams),
    queryFn: ({ pageParam }) =>
      fetchMailMessagesPage({
        folderId: listParams.folderId,
        folderIds: listParams.folderIds ?? undefined,
        search: listParams.search,
        filter: listParams.filter,
        offset: pageParam,
        limit: MAIL_LIST_PAGE_SIZE,
      }),
    initialPageParam: 0,
    staleTime: 0,
    enabled: !unsentSelected && (!unifiedRole || (unifiedFolderIds?.length ?? 0) > 0),
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.messages.length < MAIL_LIST_PAGE_SIZE) return undefined;
      return allPages.reduce((sum, page) => sum + page.messages.length, 0);
    },
  });

  const messages = useMemo(() => {
    const loaded = messagesQuery.data?.pages.flatMap((page) => page.messages) ?? [];
    return mergeStickyUnreadList(loaded, stickyUnread, selectedMessageId, Boolean(filter.unread));
  }, [messagesQuery.data, stickyUnread, selectedMessageId, filter.unread]);
  const listLoading = messagesQuery.isFetching && !messagesQuery.isFetchingNextPage;
  const listHasMore = Boolean(messagesQuery.hasNextPage);

  const selectedFolder = unifiedRole ? null : (folders.find((f) => f.id === selectedFolderId) ?? null);
  const unifiedUnread = unifiedRole
    ? folders
        .filter((folder) => folder.role === unifiedRole)
        .reduce((sum, folder) => sum + folder.unread_count, 0)
    : 0;
  const selectedFolderLabel = unsentSelected
    ? t("mail.unsent.folder")
    : unifiedRole === "inbox"
      ? t("mail.unifiedInbox")
      : unifiedRole
        ? t(`mail.folders.${unifiedRole}`)
        : selectedFolder
          ? selectedFolder.role !== "custom"
            ? t(`mail.folders.${selectedFolder.role}`)
            : selectedFolder.name
          : t("mail.title");

  const mailViewHref = useMemo(
    () =>
      buildMailViewHref({
        folderId: selectedFolderId,
        messageId: selectedMessageId,
        search,
        filter,
      }),
    [selectedFolderId, selectedMessageId, search, filter],
  );

  useEffect(() => {
    replaceMailViewUrl(mailViewHref);
  }, [mailViewHref]);

  const invalidateMailLists = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: mailKeys.all(tenantId) });
  }, [queryClient, tenantId]);

  const loadMoreMessages = useCallback(() => {
    if (messagesQuery.hasNextPage && !messagesQuery.isFetchingNextPage) {
      void messagesQuery.fetchNextPage();
    }
  }, [messagesQuery]);

  const refreshMessageList = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: [...mailKeys.all(tenantId), "messages"],
    });
    void queryClient.invalidateQueries({
      queryKey: mailKeys.folders(tenantId),
    });
  }, [queryClient, tenantId]);

  useEffect(() => {
    refreshMessageList();
    const interval = window.setInterval(refreshMessageList, MAIL_LIST_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshMessageList();
    };
    const onNotify = () => refreshMessageList();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(LIVE_NOTIFICATION_SYNC_EVENT, onNotify);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(LIVE_NOTIFICATION_SYNC_EVENT, onNotify);
    };
  }, [refreshMessageList]);

  // Deep-Link aus einer Aufgabe: passenden Ordner mitziehen
  useEffect(() => {
    if (!initialMessageId) return;
    let cancelled = false;
    void fetchMailMessageFolderId(initialMessageId).then((folderId) => {
      if (cancelled || !folderId) return;
      setSelectedFolderId(folderId);
    });
    return () => {
      cancelled = true;
    };
  }, [initialMessageId]);

  const createTag = useCallback(
    async (name: string, color: MailTagColor) => {
      await createMailTag(name, color);
      await queryClient.invalidateQueries({ queryKey: mailKeys.tags(tenantId) });
    },
    [queryClient, tenantId],
  );

  const deleteTag = useCallback(
    async (tagId: string) => {
      await deleteMailTag(tagId);
      await queryClient.invalidateQueries({ queryKey: mailKeys.tags(tenantId) });
      invalidateMailLists();
    },
    [queryClient, tenantId, invalidateMailLists],
  );

  const markFolderRead = useCallback(
    async (folderId: string) => {
      const role = parseUnifiedFolderId(folderId);
      const targetIds = role
        ? folders.filter((folder) => folder.role === role).map((folder) => folder.id)
        : [folderId];
      try {
        await Promise.all(targetIds.map((id) => markMailFolderRead(id)));
        const targetSet = new Set(targetIds);
        queryClient.setQueryData<MailFolder[]>(mailKeys.folders(tenantId), (current) =>
          (current ?? folders).map((folder) =>
            targetSet.has(folder.id) ? { ...folder, unread_count: 0 } : folder,
          ),
        );
        invalidateMailLists();
      } catch {
        appToast.error(t("saveState.feedback.saveFailed"));
      }
    },
    [queryClient, tenantId, folders, invalidateMailLists, t],
  );

  const syncFolderAccount = useCallback(
    async (accountId: string) => {
      try {
        await syncMailAccountNow(accountId);
        invalidateMailLists();
      } catch {
        appToast.error(t("saveState.feedback.saveFailed"));
      }
    },
    [invalidateMailLists, t],
  );

  const patchMessage = useCallback(
    async (messageId: string, body: Record<string, unknown>) => {
      try {
        await patchMailMessage(messageId, body);
        if (typeof body.isRead === "boolean") {
          const nextRead = body.isRead;
          queryClient.setQueryData<MailFolder[]>(mailKeys.folders(tenantId), (current) => {
            const list = current ?? folders;
            const target = list.find((folder) =>
              messages.some((row) => row.id === messageId && row.folder_id === folder.id),
            );
            const folderId =
              target?.id ?? folders.find((folder) => folder.id === selectedFolderId)?.id ?? null;
            if (!folderId) return list;
            const wasRead = messages.find((row) => row.id === messageId)?.is_read ?? false;
            const delta = folderUnreadDelta(wasRead, nextRead);
            if (delta === 0) return list;
            return list.map((folder) =>
              folder.id === folderId
                ? { ...folder, unread_count: nextFolderUnreadCount(folder.unread_count, delta) }
                : folder,
            );
          });
          setStickyUnread((current) =>
            current?.id === messageId ? { ...current, is_read: nextRead } : current,
          );
          void queryClient.invalidateQueries({
            queryKey: [...mailKeys.all(tenantId), "messages"],
          });
          void queryClient.invalidateQueries({
            queryKey: [...mailKeys.all(tenantId), "message"],
          });
          return;
        }
        invalidateMailLists();
      } catch {
        appToast.error(t("saveState.feedback.saveFailed"));
      }
    },
    [invalidateMailLists, t, queryClient, tenantId, folders, messages, selectedFolderId],
  );

  const deleteMessage = useCallback(
    async (messageId: string) => {
      const messagesKeyPrefix = [...mailKeys.all(tenantId), "messages"] as const;
      const previousLists = queryClient.getQueriesData({ queryKey: messagesKeyPrefix });
      const previousFolders = queryClient.getQueryData<MailFolder[]>(mailKeys.folders(tenantId));
      const listed =
        findMailListItem(
          queryClient.getQueryData(mailKeys.messages(tenantId, listParams)),
          messageId,
        ) ?? messages.find((row) => row.id === messageId);
      const previousSticky = stickyUnread;
      const previousSelected = selectedMessageId;

      await queryClient.cancelQueries({ queryKey: messagesKeyPrefix });
      queryClient.setQueriesData({ queryKey: messagesKeyPrefix }, (current) =>
        omitMessageFromMailPages(current as InfiniteData<MailMessagesPage> | undefined, messageId),
      );
      if (listed && !listed.is_read) {
        queryClient.setQueryData<MailFolder[]>(mailKeys.folders(tenantId), (current) =>
          (current ?? folders).map((folder) =>
            folder.id === listed.folder_id
              ? { ...folder, unread_count: nextFolderUnreadCount(folder.unread_count, -1) }
              : folder,
          ),
        );
      }
      setStickyUnread((current) => (current?.id === messageId ? null : current));
      setSelectedMessageId((current) => (current === messageId ? null : current));

      try {
        await deleteMailMessage(messageId);
        invalidateMailLists();
      } catch {
        for (const [key, data] of previousLists) {
          queryClient.setQueryData(key, data);
        }
        if (previousFolders !== undefined) {
          queryClient.setQueryData(mailKeys.folders(tenantId), previousFolders);
        }
        setStickyUnread(previousSticky);
        setSelectedMessageId(previousSelected);
        appToast.error(t("saveState.feedback.saveFailed"));
      }
    },
    [
      folders,
      invalidateMailLists,
      listParams,
      messages,
      queryClient,
      selectedMessageId,
      stickyUnread,
      t,
      tenantId,
    ],
  );

  const openCompose = useCallback((prefill: ComposePrefill | null) => {
    setComposePrefill(prefill);
    setComposeOpen(true);
  }, []);

  /** Öffnet den Aufgabendialog — aus dem Detail-Toolbar-Button oder dem Listen-Kontextmenü. */
  const openTaskDialog = useCallback(
    (messageId: string, defaultTitle: string, defaultDescription: string) => {
      setTaskDialogMessage({ id: messageId, title: defaultTitle, description: defaultDescription });
    },
    [],
  );

  if (accounts.length === 0) {
    return (
      <>
        {isMobile ? null : <ShellPageTitle title={t("mail.title")} />}
        <div
          ref={mailShellRef}
          className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-hidden rounded-none border-0 bg-transparent p-12 text-center"
        >
          {hasUnassignedAccounts ? (
            <>
              <p className="text-sm text-muted-foreground">{t("mail.noUseAccess")}</p>
              <p className="max-w-md text-sm text-muted-foreground">{t("mail.noUseAccessHint")}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  size="sm"
                  disabled={claimingAccess}
                  onClick={() => {
                    void (async () => {
                      setClaimingAccess(true);
                      try {
                        const res = await fetch("/api/mail/accounts/claim-self", { method: "POST" });
                        if (!res.ok) {
                          appToast.error(t("saveState.feedback.saveFailed"));
                          return;
                        }
                        router.refresh();
                      } catch {
                        appToast.error(t("saveState.feedback.saveFailed"));
                      } finally {
                        setClaimingAccess(false);
                      }
                    })();
                  }}
                >
                  {t("mail.claimAccess")}
                </Button>
                <Button variant="outline" size="sm" nativeButton={false} render={<a href="/dashboard/mail/settings" />}>
                  {t("mail.goToSettings")}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{t("mail.noAccounts")}</p>
              <p className="max-w-md text-sm text-muted-foreground">{t("mail.noAccountsHint")}</p>
              <Button variant="default" size="sm" nativeButton={false} render={<a href="/dashboard/mail/settings" />}>
                {t("mail.goToSettings")}
              </Button>
            </>
          )}
        </div>
      </>
    );
  }

  const mailboxNav = (
    <MailboxNav
      accounts={accounts}
      folders={folders}
      selectedFolderId={selectedFolderId}
      onSelectFolder={(folderId) => {
        setSelectedFolderId(folderId);
        setSelectedMessageId(null);
        setStickyUnread(null);
        setSearch("");
        setFolderSheetOpen(false);
      }}
      onMarkFolderRead={markFolderRead}
      onSyncAccount={syncFolderAccount}
      unsentCount={unsentMessages.length}
    />
  );

  const messageList = unsentSelected ? (
    <UnsentMessageList
      messages={unsentMessages}
      loading={unsentQuery.isLoading}
      selectedMessageId={selectedMessageId}
      onSelect={setSelectedMessageId}
    />
  ) : (
    <MessageList
      messages={messages}
      loading={listLoading}
      hasMore={listHasMore}
      folder={selectedFolder}
      folders={folders}
      unifiedInbox={
        new Set(folders.filter((folder) => folder.role === "inbox").map((folder) => folder.account_id)).size > 1
          ? {
              active: unifiedRole === "inbox",
              unread: folders
                .filter((folder) => folder.role === "inbox")
                .reduce((sum, folder) => sum + folder.unread_count, 0),
              onOpen: () => {
                setSelectedFolderId(unifiedFolderId("inbox"));
                setSelectedMessageId(null);
                setStickyUnread(null);
                setSearch("");
              },
            }
          : null
      }
      tags={tags}
      taskContext={taskContext}
      selectedMessageId={selectedMessageId}
      showAccountOrigin={Boolean(unifiedRole)}
      accounts={accounts}
      search={search}
      filter={filter}
      onSearchChange={setSearch}
      onFilterChange={(next) => {
        setFilter(next);
        if (!next.unread) setStickyUnread(null);
      }}
      onLoadMore={loadMoreMessages}
      onSelect={(message) => {
        setSelectedMessageId(message.id);
        if (filter.unread) {
          setStickyUnread(message);
        } else {
          setStickyUnread(null);
        }
        if (!message.is_read) void patchMessage(message.id, { isRead: true });
      }}
      onPatch={patchMessage}
      onDelete={deleteMessage}
      onCompose={openCompose}
      onCreateTask={openTaskDialog}
    />
  );

  const selectedUnsent = unsentMessages.find((message) => message.id === selectedMessageId) ?? null;

  const refreshUnsent = () => {
    void queryClient.invalidateQueries({ queryKey: mailKeys.unsent(tenantId) });
    invalidateMailLists();
  };

  const unsentActionFailed = (error: unknown) =>
    appToast.error(t("mail.unsent.actionFailed", { error: error instanceof Error ? error.message : String(error) }));

  const unsentBanner = selectedUnsent ? (
    <UnsentBanner
      message={selectedUnsent}
      onResend={async () => {
        try {
          await actOnUnsentMessage(selectedUnsent.id, "resend");
          appToast.success(t("mail.unsent.resent"));
          setSelectedMessageId(null);
        } catch (error) {
          unsentActionFailed(error);
        } finally {
          refreshUnsent();
        }
      }}
      onEdit={async () => {
        const res = await fetch(`/api/mail/messages/${encodeURIComponent(selectedUnsent.id)}`, { cache: "no-store" });
        if (!res.ok) {
          appToast.error(t("saveState.feedback.saveFailed"));
          return;
        }
        const { message } = (await res.json()) as { message: MailMessageDetail };
        const pick = (kind: "to" | "cc") =>
          message.recipients.filter((r) => r.kind === kind).map((r) => ({ address: r.address, name: r.name }));
        openCompose({
          accountId: message.account_id,
          to: pick("to"),
          cc: pick("cc"),
          subject: message.subject ?? "",
          bodyHtml: message.body_html ?? undefined,
          bodyText: message.body_html ? undefined : (message.body_text ?? undefined),
          replacesMessageId: message.id,
          keptAttachments: message.attachments.filter((a) => !a.is_inline).map((a) => a.filename),
        });
      }}
      onDiscard={async () => {
        if (!window.confirm(t("mail.unsent.discardConfirm"))) return;
        try {
          await actOnUnsentMessage(selectedUnsent.id, "discard");
          appToast.success(t("mail.unsent.discarded"));
          setSelectedMessageId(null);
        } catch (error) {
          unsentActionFailed(error);
        } finally {
          refreshUnsent();
        }
      }}
    />
  ) : null;

  const messageView = (onBack?: () => void) => (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      {unsentBanner}
      <div className="min-h-0 flex-1 overflow-hidden">
        <MessageView
          messageId={selectedMessageId}
          tags={tags}
          taskContext={taskContext}
          onPatch={patchMessage}
          onDelete={deleteMessage}
          onCompose={openCompose}
          onCreateTag={createTag}
          onDeleteTag={deleteTag}
          onCreateTask={openTaskDialog}
          linksRefreshToken={linksRefreshToken}
          listReturnTo={mailViewHref}
          onBack={onBack}
        />
      </div>
    </div>
  );

  const showFolderMenu = isMobile || useFolderSheet || folderPanelCollapsed;

  const compactHeader = (
    <div
      data-mail-compact-header
      className="flex shrink-0 items-center justify-start gap-2 border-b border-[var(--shell-border-subtle)] px-3 pb-1.5 touch-none"
    >
      {showFolderMenu ? (
        <Button
          variant="outline"
          size="icon-sm"
          className={isMobile ? MOBILE_CHROME_ICON_CLASS : undefined}
          aria-label={t("mail.title")}
          onClick={() => setFolderSheetOpen(true)}
        >
          <Menu01 className="size-4" />
        </Button>
      ) : null}
      <span className="flex min-w-0 flex-1 items-center justify-start gap-1.5">
        <span className="min-w-0 truncate text-left text-sm font-medium">{selectedFolderLabel}</span>
        {((selectedFolder && selectedFolder.unread_count > 0 && selectedFolder.role === "inbox") ||
          (unifiedRole === "inbox" && unifiedUnread > 0)) ? (
          <Badge
            variant="default"
            className="h-5 shrink-0 px-1.5 text-[11px] font-semibold tabular-nums"
          >
            {unifiedRole === "inbox" ? unifiedUnread : selectedFolder?.unread_count}
          </Badge>
        ) : null}
      </span>
    </div>
  );

  const listPanel = (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      {showFolderMenu && !isMobile && folderPanelCollapsed ? compactHeader : null}
      {messageList}
    </div>
  );

  const folderSheet = (
    <Sheet open={folderSheetOpen} onOpenChange={setFolderSheetOpen}>
      <SheetContent
        side="left"
        mobileLayout="drawer"
        className="gap-0 p-0"
        style={isMobile ? undefined : { width: SIDEBAR_SHEET_WIDTH }}
      >
        <SheetHeader className={MOBILE_OVERLAY_CHROME_HEADER_CLASS}>
          <SheetTitle className="text-sm font-semibold">{t("mail.title")}</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-hidden">{mailboxNav}</div>
      </SheetContent>
    </Sheet>
  );

  const shellClassName =
    "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none";
  const mobileShellClassName =
    "flex min-h-0 max-h-full flex-1 flex-col overflow-hidden rounded-none border-0 bg-[var(--shell-card-bg)] shadow-none";

  return (
    <>
      {isMobile ? null : <ShellPageTitle title={t("mail.title")} />}
      {isMobile ? (
        <div ref={mailShellRef} className={mobileShellClassName}>
          {selectedMessageId ? (
            messageView(() => setSelectedMessageId(null))
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {compactHeader}
              <div className="min-h-0 flex-1 overflow-hidden">{messageList}</div>
            </div>
          )}
          {folderSheet}
        </div>
      ) : useFolderSheet ? (
        <div ref={mailShellRef} className={shellClassName}>
          {compactHeader}
          <ResizablePanelGroup orientation="horizontal" className="min-h-0 min-w-0 flex-1 overflow-hidden">
            <ResizablePanel
              defaultSize="40%"
              minSize={`${MAIL_LIST_MIN_PX}px`}
              maxSize="55%"
              className="min-w-0 overflow-hidden"
            >
              <div className="h-full min-h-0 min-w-0 overflow-hidden">{messageList}</div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel
              defaultSize="60%"
              minSize={`${MAIL_DETAIL_MIN_PX}px`}
              className="min-w-0 overflow-hidden"
            >
              <div className="h-full min-h-0 min-w-0 overflow-hidden">{messageView()}</div>
            </ResizablePanel>
          </ResizablePanelGroup>
          {folderSheet}
        </div>
      ) : (
        <div ref={mailShellRef} className={shellClassName}>
          <ResizablePanelGroup orientation="horizontal" className="min-h-0 min-w-0 flex-1 overflow-hidden">
            <ResizablePanel
              id="mail-folders"
              defaultSize={`${MAIL_NAV_MIN_PX}px`}
              minSize={`${MAIL_NAV_MIN_PX}px`}
              maxSize="320px"
              collapsible
              collapsedSize="0%"
              groupResizeBehavior="preserve-pixel-size"
              className="overflow-hidden"
              onResize={(size) => {
                setFolderPanelCollapsed(size.inPixels <= MAIL_NAV_COLLAPSED_PX);
              }}
            >
              <div className="h-full min-h-0 min-w-0 overflow-hidden">{mailboxNav}</div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel
              id="mail-list"
              defaultSize="32%"
              minSize={`${MAIL_LIST_MIN_PX}px`}
              className="min-w-0 overflow-hidden"
            >
              <div className="h-full min-h-0 min-w-0 overflow-hidden">{listPanel}</div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel
              id="mail-detail"
              defaultSize="50%"
              minSize={`${MAIL_DETAIL_MIN_PX}px`}
              className="min-w-0 overflow-hidden"
            >
              <div className="h-full min-h-0 min-w-0 overflow-hidden">{messageView()}</div>
            </ResizablePanel>
          </ResizablePanelGroup>
          {folderSheet}
        </div>
      )}

      <ComposeDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        accounts={accounts}
        prefill={composePrefill}
        onSent={() => refreshUnsent()}
      />

      {taskContext ? (
        <MailTaskDialog
          open={taskDialogMessage !== null}
          onOpenChange={(open) => {
            if (!open) setTaskDialogMessage(null);
          }}
          messageId={taskDialogMessage?.id ?? ""}
          defaultTitle={taskDialogMessage?.title ?? ""}
          defaultDescription={taskDialogMessage?.description ?? ""}
          context={taskContext}
          onCreated={() => {
            invalidateMailLists();
            setLinksRefreshToken((n) => n + 1);
          }}
        />
      ) : null}
    </>
  );
}
