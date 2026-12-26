import type { SupabaseClient } from "@supabase/supabase-js";

import {
  mailAccountsForPurpose,
  resolveAccountUseRole,
  type MailShareRole,
  type MailUseRole,
} from "./account-access";
import { applyLocalFolderUnreadCounts } from "./folder-unread";
import { entityLinkKey } from "./entity-link-label";
import { DEFAULT_MAIL_TAG_COLOR, DEFAULT_MAIL_TAG_NAME } from "./tags";
import type {
  MailAccount,
  MailAttachment,
  MailEntityLink,
  MailFolder,
  MailListFilter,
  MailMessageDetail,
  MailMessageListItem,
  MailRecipient,
  MailTag,
} from "./types";

/**
 * Server-Loader des Mail-Moduls. Alle Queries laufen ueber den tenant-scoped
 * Supabase-Client (RLS erzwingt Mandantentrennung); PostgREST-Schema `mail`.
 */

const MESSAGE_LIST_COLUMNS =
  "id, account_id, folder_id, thread_id, direction, is_draft, subject, from_address, from_name, snippet, sent_at, received_at, is_read, is_flagged, is_archived, has_attachments, categories, link_status, send_status";

type AccountRow = MailAccount & {
  created_by: string | null;
  share_with_all_users: boolean;
  share_with_all_role: MailShareRole;
  email_account_members?: Array<{ user_id: string; role: MailUseRole }>;
};

export async function loadMailAccounts(
  supabase: SupabaseClient,
  options: { purpose: "use" | "manage"; userId: string },
): Promise<MailAccount[]> {
  const { data, error } = await supabase
    .schema("mail")
    .from("email_accounts")
    .select(
      "id, kind, provider, display_name, email_address, sync_enabled, sync_mode, status, last_error, last_sync_at, created_by, share_with_all_users, share_with_all_role, email_account_members(user_id, role)",
    )
    .order("created_at");
  if (error) throw new Error(error.message);

  const rows = (data as AccountRow[] | null) ?? [];
  const mapped = rows.map((row) => {
    const members = row.email_account_members ?? [];
    const mine = members.find((m) => m.user_id === options.userId)?.role ?? null;
    const useRole = resolveAccountUseRole({
      userId: options.userId,
      createdBy: row.created_by,
      shareWithAllUsers: Boolean(row.share_with_all_users),
      shareWithAllRole: row.share_with_all_role === "member" ? "member" : "reader",
      memberRole: mine,
    });
    const memberCountExcludingOwner = members.filter((m) => m.role !== "owner").length;
    const { email_account_members: _members, ...account } = row;
    return {
      ...account,
      share_with_all_users: Boolean(row.share_with_all_users),
      share_with_all_role: row.share_with_all_role === "member" ? "member" : "reader",
      member_count_excluding_owner: memberCountExcludingOwner,
      use_role: useRole,
    } satisfies MailAccount;
  });

  return mailAccountsForPurpose(mapped, options.purpose);
}

export async function loadMailFolders(supabase: SupabaseClient): Promise<MailFolder[]> {
  const { data, error } = await supabase
    .schema("mail")
    .from("email_folders")
    .select("id, account_id, parent_id, role, name, unread_count, total_count, is_selectable")
    .eq("is_selectable", true)
    .order("sort_order")
    .order("name");
  if (error) throw new Error(error.message);
  const folders = (data as MailFolder[]) ?? [];
  const inboxIds = folders.filter((folder) => folder.role === "inbox").map((folder) => folder.id);
  if (inboxIds.length === 0) return folders;

  const unreadByFolderId = new Map<string, number>();
  await Promise.all(
    inboxIds.map(async (folderId) => {
      const { count, error: countError } = await supabase
        .schema("mail")
        .from("email_messages")
        .select("id", { count: "exact", head: true })
        .eq("folder_id", folderId)
        .eq("is_read", false);
      if (countError) throw new Error(countError.message);
      unreadByFolderId.set(folderId, count ?? 0);
    }),
  );
  return applyLocalFolderUnreadCounts(folders, unreadByFolderId);
}

/**
 * Tag-Katalog des Mandanten. Der Standard-Tag (Nachverfolgung) wird beim
 * ersten Lesen angelegt, falls er fehlt — z. B. bei Mandanten, die nach der
 * Migration entstanden sind.
 */
export async function loadMailTags(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<MailTag[]> {
  const select = () =>
    supabase
      .schema("mail")
      .from("email_tags")
      .select("id, name, color, is_system, sort_order")
      .eq("tenant_id", tenantId)
      .order("sort_order")
      .order("name");

  const { data, error } = await select();
  if (error) throw new Error(error.message);
  const tags = (data as MailTag[]) ?? [];
  if (tags.some((tag) => tag.is_system)) return tags;

  // Anlegen als Server: Tags schreiben sonst nur Nutzer mit mail.write (B-21);
  // der System-Tag soll aber auch für reine Leser da sein.
  const { createServiceRoleClient } = await import("@/lib/database/server");
  const service = await createServiceRoleClient();
  const { error: insertError } = await service
    .schema("mail")
    .from("email_tags")
    .insert({
      tenant_id: tenantId,
      name: DEFAULT_MAIL_TAG_NAME,
      color: DEFAULT_MAIL_TAG_COLOR,
      is_system: true,
      sort_order: 0,
    });
  // Konflikt: gleichnamiger Tag existiert bereits (dann bleibt er wie er ist)
  if (insertError) return tags;

  const { data: refreshed } = await select();
  return (refreshed as MailTag[]) ?? tags;
}

export async function loadMailMessages(
  supabase: SupabaseClient,
  filter: MailListFilter,
): Promise<{ messages: MailMessageListItem[]; total: number | null }> {
  // Volltextsuche laeuft ueber die RPC (tsvector); Listenansicht ueber PostgREST.
  if (filter.query?.trim()) {
    const { data, error } = await supabase
      .schema("mail")
      .rpc("search_messages", {
        p_query: filter.query.trim(),
        p_account_id: filter.accountId ?? null,
        p_limit: filter.limit ?? 50,
      });
    if (error) throw new Error(error.message);
    const ids = ((data as Array<{ message_id: string }>) ?? []).map((r) => r.message_id);
    if (ids.length === 0) return { messages: [], total: 0 };
    let rowQuery = supabase
      .schema("mail")
      .from("email_messages")
      .select(MESSAGE_LIST_COLUMNS)
      .in("id", ids);
    if (filter.tag) rowQuery = rowQuery.contains("categories", [filter.tag]);
    const { data: rows, error: rowsError } = await rowQuery;
    if (rowsError) throw new Error(rowsError.message);
    const byId = new Map((rows as MailMessageListItem[]).map((m) => [m.id, m]));
    const messages = ids
      .map((id) => byId.get(id))
      .filter((m): m is MailMessageListItem => Boolean(m));
    return { messages, total: messages.length };
  }

  const folderIds = (filter.folderIds ?? []).filter(Boolean);
  if (folderIds.length === 0 && filter.folderIds) {
    return { messages: [], total: 0 };
  }

  // Kunde/Auftrag: Mails über die Verknüpfungen eingrenzen (Schnittmenge, höchstens 1000).
  let linkedIds: string[] | null = null;
  for (const [entityType, entityId] of [
    ["customer", filter.customerId],
    ["order", filter.orderId],
  ] as const) {
    if (!entityId) continue;
    const { data: linkRows } = await supabase
      .schema("mail")
      .from("email_entity_links")
      .select("message_id")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .eq("is_suggestion", false)
      .is("unlinked_at", null)
      .limit(1000);
    const ids = [...new Set(((linkRows as Array<{ message_id: string }>) ?? []).map((r) => r.message_id))];
    linkedIds = linkedIds ? linkedIds.filter((id) => ids.includes(id)) : ids;
  }
  if (linkedIds && linkedIds.length === 0) return { messages: [], total: 0 };

  // Von/An: Absender direkt, Empfänger über email_recipients (höchstens 500 Treffer).
  const party = filter.party?.trim().replace(/[%,()*]/g, " ").trim();
  let partyIds: string[] = [];
  if (party) {
    const { data: recipientRows } = await supabase
      .schema("mail")
      .from("email_recipients")
      .select("message_id")
      .or(`address.ilike.%${party}%,name.ilike.%${party}%`)
      .limit(500);
    partyIds = [...new Set(((recipientRows as Array<{ message_id: string }>) ?? []).map((r) => r.message_id))];
  }

  const sort = filter.sort ?? "newest";
  let query = supabase
    .schema("mail")
    .from("email_messages")
    .select(MESSAGE_LIST_COLUMNS, { count: "estimated" })
    .eq("is_draft", false);
  // sort_at = empfangen, sonst gesendet (ausgehende Mails haben kein received_at).
  if (sort === "sender") query = query.order("from_name", { ascending: true, nullsFirst: false });
  query = query
    .order("sort_at", { ascending: sort === "oldest" })
    .order("created_at", { ascending: sort === "oldest" })
    .range(filter.offset ?? 0, (filter.offset ?? 0) + (filter.limit ?? 50) - 1);

  if (filter.accountId) query = query.eq("account_id", filter.accountId);
  if (folderIds.length > 0) query = query.in("folder_id", folderIds);
  else if (filter.folderId) query = query.eq("folder_id", filter.folderId);
  if (filter.unreadOnly) query = query.eq("is_read", false);
  if (filter.flaggedOnly) query = query.eq("is_flagged", true);
  if (filter.linkStatus) query = query.eq("link_status", filter.linkStatus);
  if (filter.tag) query = query.contains("categories", [filter.tag]);
  if (filter.hasAttachments) query = query.eq("has_attachments", true);
  if (filter.sinceDays && filter.sinceDays > 0) {
    query = query.gte("sort_at", new Date(Date.now() - filter.sinceDays * 86_400_000).toISOString());
  }
  if (linkedIds) query = query.in("id", linkedIds);
  if (party) {
    const ors = [`from_address.ilike.%${party}%`, `from_name.ilike.%${party}%`];
    if (partyIds.length > 0) ors.push(`id.in.(${partyIds.join(",")})`);
    query = query.or(ors.join(","));
  }

  const { data, error, count } = await query;
  if (error) throw new Error(error.message);
  return { messages: (data as MailMessageListItem[]) ?? [], total: count ?? null };
}

export async function loadDrafts(
  supabase: SupabaseClient,
  accountId?: string,
): Promise<MailMessageListItem[]> {
  let query = supabase
    .schema("mail")
    .from("email_messages")
    .select(MESSAGE_LIST_COLUMNS)
    .eq("is_draft", true)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (accountId) query = query.eq("account_id", accountId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data as MailMessageListItem[]) ?? [];
}

export async function loadMessageDetail(
  supabase: SupabaseClient,
  messageId: string,
): Promise<MailMessageDetail | null> {
  const { data, error } = await supabase
    .schema("mail")
    .from("email_messages")
    .select(`${MESSAGE_LIST_COLUMNS}, body_html, body_text`)
    .eq("id", messageId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  const [recipients, attachments] = await Promise.all([
    supabase
      .schema("mail")
      .from("email_recipients")
      .select("id, kind, address, name")
      .eq("message_id", messageId)
      .order("position"),
    supabase
      .schema("mail")
      .from("email_attachments")
      .select("id, filename, content_type, size_bytes, is_inline, content_id, download_status")
      .eq("message_id", messageId),
  ]);

  return {
    ...(data as MailMessageDetail),
    recipients: (recipients.data as MailRecipient[]) ?? [],
    attachments: (attachments.data as MailAttachment[]) ?? [],
  };
}

export async function loadThreadMessages(
  supabase: SupabaseClient,
  threadId: string,
): Promise<MailMessageDetail[]> {
  const { data, error } = await supabase
    .schema("mail")
    .from("email_messages")
    .select(`${MESSAGE_LIST_COLUMNS}, body_html, body_text`)
    .eq("thread_id", threadId)
    .eq("is_draft", false)
    .order("sort_at", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  const messages = (data as MailMessageDetail[]) ?? [];
  if (messages.length === 0) return [];

  const ids = messages.map((m) => m.id);
  const [recipients, attachments] = await Promise.all([
    supabase
      .schema("mail")
      .from("email_recipients")
      .select("id, message_id, kind, address, name")
      .in("message_id", ids)
      .order("position"),
    supabase
      .schema("mail")
      .from("email_attachments")
      .select("id, message_id, filename, content_type, size_bytes, is_inline, content_id, download_status")
      .in("message_id", ids),
  ]);

  const recipientRows = (recipients.data as Array<MailRecipient & { message_id: string }>) ?? [];
  const attachmentRows = (attachments.data as Array<MailAttachment & { message_id: string }>) ?? [];
  return messages.map((message) => ({
    ...message,
    recipients: recipientRows.filter((r) => r.message_id === message.id),
    attachments: attachmentRows.filter((a) => a.message_id === message.id),
  }));
}

export async function loadEntityLinks(
  supabase: SupabaseClient,
  messageId: string,
): Promise<MailEntityLink[]> {
  const { data, error } = await supabase
    .schema("mail")
    .from("email_entity_links")
    .select("id, entity_type, entity_id, link_role, confidence, source, is_suggestion")
    .eq("message_id", messageId)
    .is("unlinked_at", null)
    .order("link_role");
  if (error) throw new Error(error.message);
  const links = (data as MailEntityLink[]) ?? [];
  if (links.length === 0) return links;

  // Labels serverseitig aufloesen (tenant-scoped Client). Clientseitiges RPC
  // scheitert leicht an fehlendem Tenant-Kontext und faellt dann auf die ID zurueck.
  const { data: labelRows } = await supabase.schema("mail").rpc("resolve_link_labels", {
    p_links: links.map((link) => ({
      entity_type: link.entity_type,
      entity_id: link.entity_id,
    })),
  });
  const labelByKey = new Map<string, string>();
  for (const row of (labelRows as Array<{ entity_type: string; entity_id: string; label: string }> | null) ?? []) {
    if (!row?.label) continue;
    labelByKey.set(entityLinkKey(row.entity_type, String(row.entity_id)), row.label);
  }

  return links.map((link) => ({
    ...link,
    entity_label: labelByKey.get(entityLinkKey(link.entity_type, link.entity_id)) ?? link.entity_label ?? null,
  }));
}
