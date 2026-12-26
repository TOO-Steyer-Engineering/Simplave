"use client";

import { useMemo } from "react";

import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";

/** Deckt sich mit den drei Werten, die `handleInvitation` in MailCalendarClient akzeptiert. */
export type MailCalendarInvitationResponse = "accepted" | "declined" | "tentative";

export type MailCalendarContextActionsInput = {
  eventId: string;
  t: (key: string) => string;
  onOpen: () => void;
  /** Erstes Menü-Label. Standard ist „Öffnen“; im Termin-Detail „Bearbeiten“. */
  openLabel?: string;
  onRespond: (response: MailCalendarInvitationResponse) => void;
  onDelete: () => void;
};

export function buildMailCalendarContextActions(
  input: MailCalendarContextActionsInput,
): AppContextMenuAction[] {
  const { t } = input;

  return [
    { id: "open", label: input.openLabel ?? t("projects.list.open"), onSelect: input.onOpen },
    {
      id: "accept",
      label: t("mail.calendar.accept"),
      separatorBefore: true,
      onSelect: () => input.onRespond("accepted"),
    },
    {
      id: "tentative",
      label: t("mail.calendar.tentative"),
      onSelect: () => input.onRespond("tentative"),
    },
    {
      id: "decline",
      label: t("mail.calendar.decline"),
      onSelect: () => input.onRespond("declined"),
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

export function useMailCalendarContextActions(
  input: MailCalendarContextActionsInput,
): AppContextMenuAction[] {
  // Einzeln destrukturiert statt `input` als Ganzes zu verwenden — sonst leitet
  // der React Compiler eine Abhängigkeit vom gesamten (bei jedem Render neu
  // gebauten) Objekt ab, die nicht zur expliziten Dep-Liste passt.
  const { eventId, t, onOpen, openLabel, onRespond, onDelete } = input;

  return useMemo(
    () => buildMailCalendarContextActions({ eventId, t, onOpen, openLabel, onRespond, onDelete }),
    [eventId, t, onOpen, openLabel, onRespond, onDelete],
  );
}
