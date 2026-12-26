import type { InfiniteData } from "@tanstack/react-query";

import type { MailMessagesPage } from "./mail-api.client";
import type { MailMessageListItem } from "./types";

/** Entfernt eine Mail aus dem Infinite-Query-Cache, ohne die Originaldaten zu mutieren. */
export function omitMessageFromMailPages(
  data: InfiniteData<MailMessagesPage> | undefined,
  messageId: string,
): InfiniteData<MailMessagesPage> | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      messages: page.messages.filter((row) => row.id !== messageId),
    })),
  };
}

export function findMailListItem(
  data: InfiniteData<MailMessagesPage> | undefined,
  messageId: string,
): MailMessageListItem | undefined {
  if (!data) return undefined;
  for (const page of data.pages) {
    const found = page.messages.find((row) => row.id === messageId);
    if (found) return found;
  }
  return undefined;
}
