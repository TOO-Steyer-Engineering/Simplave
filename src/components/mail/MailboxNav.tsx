"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Users } from "lucide-react";

import { useI18n } from "@/i18n/I18nProvider";
import type { MailAccount, MailFolder } from "@/lib/mail/types";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { Badge } from "@/components/ui/badge";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { isUnsentFolder, UNSENT_FOLDER_ID } from "@/lib/mail/unsent-folder";
import { Routes } from "@/lib/routes";
import { formatMailAccountOptionLabel } from "@/lib/mail/mailbox-signature";
import { buildUnifiedFolderRows, UNIFIED_NAV_ID } from "@/lib/mail/unified-mailbox";

function isGroupMailbox(kind: MailAccount["kind"]) {
  return kind === "shared" || kind === "team";
}

function groupMailboxLabelKey(kind: MailAccount["kind"]) {
  return kind === "team" ? "mail.settings.kindTeam" : "mail.settings.kindShared";
}

/** Ordner-Navigation: Konten -> Standardordner zuerst, dann Custom-Ordner. */

const ROLE_ORDER: Record<string, number> = {
  inbox: 0,
  drafts: 1,
  sent: 2,
  archive: 3,
  spam: 4,
  trash: 5,
  custom: 6,
};

export function MailboxNav({
  accounts,
  folders,
  selectedFolderId,
  onSelectFolder,
  onMarkFolderRead,
  onSyncAccount,
  unsentCount = 0,
}: {
  accounts: MailAccount[];
  folders: MailFolder[];
  selectedFolderId: string | null;
  onSelectFolder: (folderId: string) => void;
  onMarkFolderRead: (folderId: string) => void;
  onSyncAccount: (accountId: string) => void;
  /** Ordner „Nicht gesendet“ erscheint nur, wenn etwas hängt (oder er gewählt ist). */
  unsentCount?: number;
}) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const accountIds = useMemo(() => accounts.map((account) => account.id), [accounts]);
  const unifiedRows = useMemo(() => buildUnifiedFolderRows(folders), [folders]);
  const unifiedInbox = unifiedRows.find((row) => row.role === "inbox") ?? null;
  const unifiedOtherRows = unifiedRows.filter((row) => row.role !== "inbox");
  const [openAccountIds, setOpenAccountIds] = useState<string[]>(() =>
    unifiedOtherRows.length > 0 ? [UNIFIED_NAV_ID, ...accountIds] : accountIds,
  );

  useEffect(() => {
    setOpenAccountIds((prev) => {
      const valid = new Set(accountIds);
      const kept = prev.filter((id) => valid.has(id) || id === UNIFIED_NAV_ID);
      const missing = accountIds.filter((id) => !kept.includes(id));
      const withUnified =
        unifiedOtherRows.length > 0 && !kept.includes(UNIFIED_NAV_ID) ? [UNIFIED_NAV_ID, ...kept] : kept;
      if (missing.length === 0 && withUnified.length === prev.length) return prev;
      return [...withUnified, ...missing];
    });
  }, [accountIds, unifiedOtherRows.length]);

  useEffect(() => {
    if (!selectedFolderId) return;
    const accountId = folders.find((folder) => folder.id === selectedFolderId)?.account_id;
    if (!accountId) return;
    setOpenAccountIds((prev) => (prev.includes(accountId) ? prev : [...prev, accountId]));
  }, [selectedFolderId, folders]);

  const folderLabel = (folder: MailFolder) =>
    folder.role !== "custom" ? t(`mail.folders.${folder.role}`) : folder.name;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-3 pt-2">
        {unifiedInbox ? (
          <button
            type="button"
            onClick={() => onSelectFolder(unifiedInbox.id)}
            className={cn(
              "mb-1 flex w-full min-w-0 items-center justify-between gap-1 rounded-md px-2 text-left text-sm hover:bg-accent",
              isMobile ? "min-h-8 py-1.5" : "py-1.5",
              selectedFolderId === unifiedInbox.id && "bg-accent font-medium",
            )}
          >
            <span className="min-w-0 truncate">{t("mail.unifiedInbox")}</span>
            {unifiedInbox.unreadCount > 0 ? (
              <Badge
                variant="default"
                className="ml-1 h-5 shrink-0 px-1.5 text-[11px] font-semibold tabular-nums"
              >
                {unifiedInbox.unreadCount}
              </Badge>
            ) : null}
          </button>
        ) : null}
        <Accordion
          multiple
          value={openAccountIds}
          onValueChange={setOpenAccountIds}
          className="min-w-0 gap-0"
        >
          {unifiedOtherRows.length > 0 ? (
            <AccordionItem value={UNIFIED_NAV_ID} className="mb-0.5 min-w-0 border-b-0 not-last:border-b-0">
              <AccordionTrigger
                className={cn(
                  "min-w-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-accent hover:no-underline",
                  isMobile ? "min-h-8 py-1.5" : "py-1.5",
                  "**:data-[slot=accordion-trigger-icon]:size-3.5",
                )}
              >
                <span className="min-w-0 flex-1 truncate text-left">{t("mail.allAccounts")}</span>
              </AccordionTrigger>
              <AccordionContent className="pb-0 [&_a]:no-underline">
                <ul className="min-w-0 space-y-0.5">
                  {unifiedOtherRows.map((row) => (
                    <li key={row.id} className="min-w-0">
                      <AppContextMenuSurface
                        actions={[
                          {
                            id: "mark-all-read",
                            label: t("contextMenu.mail.folderMarkAllRead"),
                            onSelect: () => onMarkFolderRead(row.id),
                          },
                        ]}
                        render={
                          <button
                            type="button"
                            onClick={() => onSelectFolder(row.id)}
                            className={cn(
                              "flex w-full min-w-0 items-center justify-between gap-1 rounded-md px-2 text-left text-sm hover:bg-accent",
                              isMobile ? "min-h-8 py-1.5" : "py-1.5",
                              selectedFolderId === row.id && "bg-accent font-medium",
                            )}
                          />
                        }
                      >
                        <span className="min-w-0 truncate">{t(`mail.folders.${row.role}`)}</span>
                        {row.unreadCount > 0 && row.role === "inbox" ? (
                          <Badge
                            variant="default"
                            className="ml-1 h-5 shrink-0 px-1.5 text-[11px] font-semibold tabular-nums"
                          >
                            {row.unreadCount}
                          </Badge>
                        ) : null}
                      </AppContextMenuSurface>
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          ) : null}
          {accounts.map((account) => {
            const accountFolders = folders
              .filter((f) => f.account_id === account.id && f.role !== "calendar" && f.role !== "contacts")
              .sort(
                (a, b) =>
                  (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9) || a.name.localeCompare(b.name),
              );
            return (
              <AccordionItem
                key={account.id}
                value={account.id}
                className="mt-3 min-w-0 border-b-0 not-last:border-b-0"
              >
                <AccordionTrigger
                  className={cn(
                    "min-w-0 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-foreground hover:bg-accent hover:no-underline",
                    isMobile ? "min-h-8 py-2" : "py-2",
                    "**:data-[slot=accordion-trigger-icon]:size-3.5",
                  )}
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-left">
                      {formatMailAccountOptionLabel(account)}
                    </span>
                    {account.status === "error" ? (
                      <Badge variant="destructive" className="h-4 shrink-0 px-1 text-[10px]">
                        !
                      </Badge>
                    ) : null}
                  </span>
                  {isGroupMailbox(account.kind) ? (
                    <span
                      className="pointer-events-none shrink-0"
                      title={t(groupMailboxLabelKey(account.kind))}
                    >
                      <Users className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      <span className="sr-only">{t(groupMailboxLabelKey(account.kind))}</span>
                    </span>
                  ) : null}
                </AccordionTrigger>
                <AccordionContent className="pb-0 [&_a]:no-underline">
                  <ul className="min-w-0 space-y-0.5">
                    {accountFolders.map((folder) => (
                      <li key={folder.id} className="min-w-0">
                        <AppContextMenuSurface
                          actions={[
                            {
                              id: "mark-all-read",
                              label: t("contextMenu.mail.folderMarkAllRead"),
                              onSelect: () => onMarkFolderRead(folder.id),
                            },
                            {
                              id: "sync",
                              label: t("contextMenu.mail.folderSync"),
                              onSelect: () => onSyncAccount(folder.account_id),
                            },
                          ]}
                          render={
                            <button
                              type="button"
                              onClick={() => onSelectFolder(folder.id)}
                              className={cn(
                                "flex w-full min-w-0 items-center justify-between gap-1 rounded-md px-2 text-left text-sm hover:bg-accent",
                                isMobile ? "min-h-8 py-1.5" : "py-1.5",
                                selectedFolderId === folder.id && "bg-accent font-medium",
                              )}
                            />
                          }
                        >
                          <span className="min-w-0 truncate">{folderLabel(folder)}</span>
                          {folder.unread_count > 0 && folder.role === "inbox" ? (
                            <Badge
                              variant="default"
                              className="ml-1 h-5 shrink-0 px-1.5 text-[11px] font-semibold tabular-nums"
                            >
                              {folder.unread_count}
                            </Badge>
                          ) : null}
                        </AppContextMenuSurface>
                      </li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
        {unsentCount > 0 || isUnsentFolder(selectedFolderId) ? (
          <div className="mt-3 border-t border-[var(--shell-border-subtle)] pt-2">
            <button
              type="button"
              onClick={() => onSelectFolder(UNSENT_FOLDER_ID)}
              data-mail-unsent-folder
              className={cn(
                "flex w-full min-w-0 items-center justify-between gap-1 rounded-md px-2 text-left text-sm text-[var(--status-bad-fg)] hover:bg-accent",
                isMobile ? "min-h-8 py-1.5" : "py-1.5",
                isUnsentFolder(selectedFolderId) && "bg-[var(--status-bad-bg)] font-semibold",
              )}
            >
              <span className="min-w-0 truncate">{t("mail.unsent.folder")}</span>
              {unsentCount > 0 ? (
                <Badge variant="destructive" className="ml-1 h-5 shrink-0 px-1.5 text-[11px] font-semibold tabular-nums">
                  {unsentCount}
                </Badge>
              ) : null}
            </button>
          </div>
        ) : null}
      </div>
      <div className="min-w-0 shrink-0 space-y-0.5 overflow-hidden border-t px-3 py-1.5">
        <Link
          href={Routes.mail.signature}
          className={cn(
            "block min-w-0 truncate text-xs text-muted-foreground hover:text-foreground",
            isMobile && "flex min-h-8 items-center",
          )}
        >
          {t("nav.appMailSignature")}
        </Link>
        <Link
          href={Routes.mail.settings}
          className={cn(
            "block min-w-0 truncate text-xs text-muted-foreground hover:text-foreground",
            isMobile && "flex min-h-8 items-center",
          )}
        >
          {t("mail.goToSettings")}
        </Link>
        <Link
          href={Routes.mail.settingsCleanup}
          className={cn(
            "block min-w-0 truncate text-xs text-muted-foreground hover:text-foreground",
            isMobile && "flex min-h-8 items-center",
          )}
        >
          {t("mail.settings.cleanupTitle")}
        </Link>
      </div>
    </div>
  );
}
