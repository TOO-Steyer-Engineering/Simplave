/** Gemeinsame Typen des Mail-Moduls (Frontend + API). */

export type MailUseRole = "owner" | "member" | "reader";
export type MailShareRole = "reader" | "member";

export type MailAccount = {
  id: string;
  kind: "personal" | "team" | "shared";
  provider: "ews" | "imap_smtp" | "microsoft365_graph" | "google_gmail";
  display_name: string;
  email_address: string;
  sync_enabled: boolean;
  sync_mode: "push" | "polling" | "manual";
  status: "pending" | "active" | "error" | "disabled";
  last_error: string | null;
  last_sync_at: string | null;
  created_by?: string | null;
  share_with_all_users?: boolean;
  share_with_all_role?: MailShareRole;
  member_count_excluding_owner?: number;
  use_role?: MailUseRole | null;
};

export type MailFolder = {
  id: string;
  account_id: string;
  parent_id: string | null;
  role:
    | "inbox"
    | "sent"
    | "drafts"
    | "archive"
    | "trash"
    | "spam"
    | "custom"
    | "calendar"
    | "contacts";
  name: string;
  unread_count: number;
  total_count: number;
  is_selectable: boolean;
};

export type MailMessageListItem = {
  id: string;
  account_id: string;
  folder_id: string | null;
  thread_id: string | null;
  direction: "inbound" | "outbound";
  is_draft: boolean;
  subject: string;
  from_address: string | null;
  from_name: string | null;
  snippet: string | null;
  sent_at: string | null;
  received_at: string | null;
  is_read: boolean;
  is_flagged: boolean;
  is_archived: boolean;
  has_attachments: boolean;
  /** Tag-Namen (Outlook-Kategorien) — Katalog in mail.email_tags */
  categories: string[];
  link_status: "unassigned" | "suggested" | "linked";
  send_status: "queued" | "sending" | "sent" | "failed" | "cancelled" | null;
};

export type MailTagColor = "amber" | "blue" | "green" | "red" | "purple" | "gray";

export type MailTag = {
  id: string;
  name: string;
  color: MailTagColor;
  /** Standard-Tag des Mandanten (Nachverfolgung) — nicht loeschbar */
  is_system: boolean;
  sort_order: number;
};

export type MailMessageDetail = MailMessageListItem & {
  body_html: string | null;
  body_text: string | null;
  recipients: MailRecipient[];
  attachments: MailAttachment[];
};

export type MailRecipient = {
  id: string;
  kind: "to" | "cc" | "bcc" | "reply_to";
  address: string;
  name: string | null;
};

export type MailAttachment = {
  id: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  is_inline: boolean;
  /** MIME Content-ID (ohne/mit <>); fuer cid:-Rewriting im HTML-Body */
  content_id?: string | null;
  download_status: "pending" | "stored" | "failed" | "skipped_oversize";
};

export type MailEntityLink = {
  id: string;
  entity_type: string;
  entity_id: string;
  link_role: "primary" | "secondary";
  confidence: number;
  source: string;
  is_suggestion: boolean;
  /** Anzeige-Label, aufgeloest ueber die Registry */
  entity_label?: string | null;
};

export type MailListFilter = {
  accountId?: string;
  folderId?: string;
  /** Mehrere Ordner derselben Rolle (Sammelansicht). */
  folderIds?: string[];
  query?: string;
  unreadOnly?: boolean;
  flaggedOnly?: boolean;
  linkStatus?: "unassigned" | "suggested" | "linked";
  /** Tag-Name; filtert auf categories @> [tag] */
  tag?: string;
  /** Sortierung: neueste (Standard), älteste zuerst oder nach Absender. */
  sort?: "newest" | "oldest" | "sender";
  /** Nur Mails der letzten n Tage. */
  sinceDays?: number;
  /** Absender oder Empfänger (Name/Adresse enthält). */
  party?: string;
  hasAttachments?: boolean;
  /** Nur Mails, die mit diesem Kunden bzw. Auftrag verknüpft sind. */
  customerId?: string;
  orderId?: string;
  limit?: number;
  offset?: number;
};
