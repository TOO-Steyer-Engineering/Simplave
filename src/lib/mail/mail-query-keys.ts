/** Query-Keys für das Mail-Modul — immer mit tenantId. */

export type MailMessageListFilter = {
  unread?: boolean;
  flagged?: boolean;
  unassigned?: boolean;
  tag?: string;
  sort?: "newest" | "oldest" | "sender";
  sinceDays?: number;
  party?: string;
  attachments?: boolean;
  customer?: { id: string; label: string };
  order?: { id: string; label: string };
};

export type MailMessagesQueryParams = {
  folderId: string | null;
  search: string;
  filter: MailMessageListFilter;
};

export const mailKeys = {
  all: (tenantId: string) => ["mail", tenantId] as const,
  accounts: (tenantId: string) => [...mailKeys.all(tenantId), "accounts"] as const,
  folders: (tenantId: string) => [...mailKeys.all(tenantId), "folders"] as const,
  tags: (tenantId: string) => [...mailKeys.all(tenantId), "tags"] as const,
  messages: (tenantId: string, params: MailMessagesQueryParams) =>
    [...mailKeys.all(tenantId), "messages", params] as const,
  unsent: (tenantId: string) => [...mailKeys.all(tenantId), "unsent"] as const,
  message: (tenantId: string, messageId: string) =>
    [...mailKeys.all(tenantId), "message", messageId] as const,
};
