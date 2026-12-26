import type { MailFolder, MailMessageListItem, MailTag, MailTagColor } from "@/lib/mail/types";
import type { MailMessageListFilter } from "@/lib/mail/mail-query-keys";

export const MAIL_LIST_PAGE_SIZE = 100;

export type MailMessagesPage = {
  messages: MailMessageListItem[];
};

export async function fetchMailMessagesPage(input: {
  folderId: string | null;
  folderIds?: string[];
  search: string;
  filter: MailMessageListFilter;
  offset: number;
  limit?: number;
}): Promise<MailMessagesPage> {
  const params = new URLSearchParams();
  if (input.search.trim()) params.set("q", input.search.trim());
  else if (input.folderIds && input.folderIds.length > 0) {
    params.set("folderIds", input.folderIds.join(","));
  } else if (input.folderId) params.set("folderId", input.folderId);
  if (input.filter.unread) params.set("unread", "1");
  if (input.filter.flagged) params.set("flagged", "1");
  if (input.filter.unassigned) params.set("linkStatus", "unassigned");
  if (input.filter.tag) params.set("tag", input.filter.tag);
  if (input.filter.sort && input.filter.sort !== "newest") params.set("sort", input.filter.sort);
  if (input.filter.sinceDays) params.set("since", String(input.filter.sinceDays));
  if (input.filter.party?.trim()) params.set("party", input.filter.party.trim());
  if (input.filter.attachments) params.set("attachments", "1");
  if (input.filter.customer) params.set("customerId", input.filter.customer.id);
  if (input.filter.order) params.set("orderId", input.filter.order.id);
  params.set("limit", String(input.limit ?? MAIL_LIST_PAGE_SIZE));
  params.set("offset", String(input.offset));

  const res = await fetch(`/api/mail/messages?${params.toString()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`mail_messages_fetch_failed:${res.status}`);
  return (await res.json()) as MailMessagesPage;
}

export async function fetchMailFolders(): Promise<MailFolder[]> {
  const res = await fetch("/api/mail/folders", { cache: "no-store" });
  if (!res.ok) throw new Error(`mail_folders_fetch_failed:${res.status}`);
  const data = (await res.json()) as { folders: MailFolder[] };
  return data.folders;
}

export async function fetchMailTags(): Promise<MailTag[]> {
  const res = await fetch("/api/mail/tags", { cache: "no-store" });
  if (!res.ok) throw new Error(`mail_tags_fetch_failed:${res.status}`);
  const data = (await res.json()) as { tags: MailTag[] };
  return data.tags;
}

export async function createMailTag(name: string, color: MailTagColor): Promise<void> {
  const res = await fetch("/api/mail/tags", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, color }),
  });
  if (!res.ok) throw new Error(`mail_tag_create_failed:${res.status}`);
}

export async function deleteMailTag(tagId: string): Promise<void> {
  const res = await fetch("/api/mail/tags", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tagId }),
  });
  if (!res.ok) throw new Error(`mail_tag_delete_failed:${res.status}`);
}

export async function fetchMailMessageFolderId(messageId: string): Promise<string | null> {
  const res = await fetch(`/api/mail/messages/${messageId}`, { cache: "no-store" });
  if (!res.ok) return null;
  const data = (await res.json()) as { message: { folder_id: string | null } };
  return data.message.folder_id ?? null;
}

export async function patchMailMessage(
  messageId: string,
  body: Record<string, unknown>,
): Promise<void> {
  const res = await fetch(`/api/mail/messages/${messageId}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`mail_message_patch_failed:${res.status}`);
}

export async function deleteMailMessage(messageId: string): Promise<void> {
  const res = await fetch(`/api/mail/messages/${messageId}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`mail_message_delete_failed:${res.status}`);
}

export async function markMailFolderRead(folderId: string): Promise<void> {
  const res = await fetch(`/api/mail/folders/${folderId}/mark-all-read`, { method: "POST" });
  if (!res.ok) throw new Error(`mail_folder_mark_read_failed:${res.status}`);
}

export async function syncMailAccountNow(accountId: string): Promise<void> {
  const res = await fetch(`/api/mail/accounts/${accountId}/sync-now`, { method: "POST" });
  if (!res.ok) throw new Error(`mail_account_sync_failed:${res.status}`);
}

export async function fetchUnsentMessages(): Promise<import("./unsent-folder").UnsentMessageItem[]> {
  const res = await fetch("/api/mail/unsent", { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return ((await res.json()) as { messages: import("./unsent-folder").UnsentMessageItem[] }).messages;
}

/** Nicht gesendete Mail erneut senden oder verwerfen. */
export async function actOnUnsentMessage(messageId: string, action: "resend" | "discard"): Promise<void> {
  const res = await fetch(`/api/mail/messages/${encodeURIComponent(messageId)}/${action}`, { method: "POST" });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `HTTP ${res.status}`);
  }
}
