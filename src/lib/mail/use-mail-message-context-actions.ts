"use client";

import { useMemo } from "react";

import type { MailFolder, MailMessageListItem, MailTag } from "@/lib/mail/types";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";

export type MailMessageContextActionsInput = {
  message: MailMessageListItem;
  folders: MailFolder[];
  tags: MailTag[];
  hasTaskContext: boolean;
  t: (key: string) => string;
  onReply: (mode: "reply" | "reply_all" | "forward") => void;
  onPatch: (body: Record<string, unknown>) => void;
  onMove: (targetFolderId: string) => void;
  onToggleTag: (tagName: string) => void;
  onCreateTask: () => void;
  onDelete: () => void;
};

export function buildMailMessageContextActions(
  input: MailMessageContextActionsInput,
): AppContextMenuAction[] {
  const { message, folders, tags, hasTaskContext, t } = input;
  const current = message.categories ?? [];
  // Archiv-Ordner des Kontos der Nachricht — es gibt keinen globalen
  // Archiv-Ordner, jedes Konto hat (hoechstens) seinen eigenen.
  const archiveFolder = folders.find(
    (folder) => folder.account_id === message.account_id && folder.role === "archive",
  );

  return [
    { id: "reply", label: t("mail.reply"), onSelect: () => input.onReply("reply") },
    { id: "reply-all", label: t("mail.replyAll"), onSelect: () => input.onReply("reply_all") },
    { id: "forward", label: t("mail.forward"), onSelect: () => input.onReply("forward") },
    {
      id: "read",
      label: message.is_read ? t("mail.markUnread") : t("mail.markRead"),
      separatorBefore: true,
      onSelect: () => input.onPatch({ isRead: !message.is_read }),
    },
    {
      id: "flag",
      label: message.is_flagged ? t("mail.unflag") : t("mail.flag"),
      onSelect: () => input.onPatch({ isFlagged: !message.is_flagged }),
    },
    {
      id: "archive",
      label: t("contextMenu.mail.archive"),
      hidden: !archiveFolder,
      onSelect: () => {
        if (archiveFolder) input.onMove(archiveFolder.id);
      },
    },
    {
      id: "tags",
      label: t("contextMenu.mail.tagsGroup"),
      children: tags.map((tag) => ({
        id: `tag:${tag.name}`,
        label: tag.name,
        checked: current.includes(tag.name),
        onSelect: () => input.onToggleTag(tag.name),
      })),
    },
    {
      id: "move",
      label: t("contextMenu.mail.moveGroup"),
      children: folders.map((folder) => ({
        id: `move:${folder.id}`,
        label: folder.role !== "custom" ? t(`mail.folders.${folder.role}`) : folder.name,
        disabled: folder.id === message.folder_id,
        checked: folder.id === message.folder_id,
        onSelect: () => input.onMove(folder.id),
      })),
    },
    {
      id: "task",
      label: t("mail.task.create"),
      hidden: !hasTaskContext,
      separatorBefore: true,
      onSelect: input.onCreateTask,
    },
    {
      id: "delete",
      label: t("common.delete"),
      variant: "destructive",
      separatorBefore: true,
      onSelect: input.onDelete,
    },
  ];
}

export function useMailMessageContextActions(
  input: MailMessageContextActionsInput,
): AppContextMenuAction[] {
  // Einzeln destrukturiert statt `input` als Ganzes zu verwenden — sonst leitet
  // der React Compiler eine Abhängigkeit vom gesamten (bei jedem Render neu
  // gebauten) Objekt ab, die nicht zur expliziten Dep-Liste passt.
  const {
    message,
    folders,
    tags,
    hasTaskContext,
    t,
    onReply,
    onPatch,
    onMove,
    onToggleTag,
    onCreateTask,
    onDelete,
  } = input;

  return useMemo(
    () =>
      buildMailMessageContextActions({
        message,
        folders,
        tags,
        hasTaskContext,
        t,
        onReply,
        onPatch,
        onMove,
        onToggleTag,
        onCreateTask,
        onDelete,
      }),
    [
      message,
      folders,
      tags,
      hasTaskContext,
      t,
      onReply,
      onPatch,
      onMove,
      onToggleTag,
      onCreateTask,
      onDelete,
    ],
  );
}
