import type { NormalizedAttachment } from "../mime/ingest.js";

/**
 * Provider-neutrales Interface. Jeder Provider (EWS, IMAP/SMTP, Graph, Gmail)
 * implementiert genau diese technischen Operationen — keine Geschaeftslogik.
 */

export type ProviderKind = "ews" | "imap_smtp" | "microsoft365_graph" | "google_gmail";

export type AccountConfig = {
  id: string;
  tenantId: string;
  provider: ProviderKind;
  emailAddress: string;
  /** Shared-/Team-Postfach (EWS-Impersonation / Delegate) */
  targetMailboxAddress?: string | null;
  ewsUrl?: string | null;
  imapHost?: string | null;
  imapPort?: number | null;
  imapTls?: boolean;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpTls?: boolean;
  allowSelfSigned?: boolean;
  authMethod: "basic" | "ntlm" | "oauth";
  /** Entschluesselte Credentials — nur in-memory, niemals loggen/persistieren. */
  username?: string | null;
  password?: string | null;
  oauthAccessToken?: string | null;
};

export type FolderRole =
  | "inbox"
  | "sent"
  | "drafts"
  | "archive"
  | "trash"
  | "spam"
  | "custom"
  | "calendar"
  | "contacts";

export type RemoteFolder = {
  providerFolderId: string;
  parentProviderFolderId: string | null;
  name: string;
  role: FolderRole;
  totalCount?: number | null;
  unreadCount?: number | null;
};

export type SyncChange =
  | { kind: "added" | "updated"; providerMessageId: string; isRead?: boolean; isFlagged?: boolean }
  | { kind: "deleted"; providerMessageId: string };

export type FolderSyncResult = {
  changes: SyncChange[];
  /** Neuer Sync-Cursor (EWS SyncState / IMAP uidvalidity:uidnext / Graph deltaLink) */
  syncToken: string;
  /** true, wenn weitere Seiten ausstehen (sofort erneut aufrufen) */
  hasMore: boolean;
};

export type FetchedMessage = {
  providerMessageId: string;
  /** Vollstaendige RFC-5322-Rohnachricht */
  raw: Buffer;
  conversationId?: string | null;
  isRead?: boolean;
  isFlagged?: boolean;
};

export type OutgoingAttachment = {
  filename: string;
  contentType: string;
  content: Buffer;
  contentId?: string | null;
  inline?: boolean;
};

export type OutgoingMessage = {
  from: { address: string; name?: string | null };
  to: Array<{ address: string; name?: string | null }>;
  cc?: Array<{ address: string; name?: string | null }>;
  bcc?: Array<{ address: string; name?: string | null }>;
  replyTo?: string | null;
  subject: string;
  html?: string | null;
  text?: string | null;
  attachments?: OutgoingAttachment[];
  inReplyTo?: string | null;
  references?: string[];
};

export type SendResult = {
  providerMessageId?: string | null;
  internetMessageId?: string | null;
};

export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "auth_failed"
      | "connection_failed"
      | "not_found"
      | "throttled"
      | "invalid_config"
      | "send_rejected"
      | "unknown",
    public readonly retryable: boolean,
  ) {
    super(message);
  }
}

export interface MailProvider {
  readonly kind: ProviderKind;
  testConnection(): Promise<void>;
  listFolders(): Promise<RemoteFolder[]>;
  syncFolder(providerFolderId: string, syncToken: string | null): Promise<FolderSyncResult>;
  fetchMessage(providerFolderId: string, providerMessageId: string): Promise<FetchedMessage>;
  /** Graph: fileAttachment-Metadaten + contentBytes nachladen (MIME-Ergaenzung). */
  listFileAttachments?(providerMessageId: string): Promise<NormalizedAttachment[]>;
  sendMessage(message: OutgoingMessage): Promise<SendResult>;
  /** Legt die Nachricht als Entwurf im Entwürfe-Ordner des Postfachs ab (nicht senden). */
  saveDraft?(message: OutgoingMessage): Promise<SendResult>;
  setRead?(providerFolderId: string, providerMessageId: string, read: boolean): Promise<void>;
  setFlagged?(providerFolderId: string, providerMessageId: string, flagged: boolean): Promise<void>;
  moveMessage?(providerMessageId: string, fromFolderId: string, toFolderId: string): Promise<string>;
  deleteMessage?(providerFolderId: string, providerMessageId: string): Promise<void>;
  /**
   * Langlebige Push-Verbindung (EWS-Streaming / IMAP IDLE) auf der Inbox.
   * `onChange` feuert bei jeder Aenderung; Rueckgabe ist eine close()-Funktion.
   * Der Aufrufer (Push-Manager) kuemmert sich um Recycle/Neustart.
   */
  subscribePush?(onChange: () => void, onError: (error: Error) => void): Promise<() => Promise<void>>;
  // ── Kalender (bidirektional) ────────────────────────
  listCalendars?(): Promise<RemoteCalendarListItem[]>;
  listJoinedGroups?(): Promise<RemoteCalendarGroup[]>;
  syncCalendar?(syncToken: string | null, target?: CalendarSyncTarget): Promise<CalendarSyncResult>;
  createCalendarEvent?(event: OutgoingCalendarEvent): Promise<{ providerEventId: string }>;
  updateCalendarEvent?(providerEventId: string, event: OutgoingCalendarEvent): Promise<void>;
  deleteCalendarEvent?(providerEventId: string): Promise<void>;
  // ── Kontakte ────────────────────────────────────────
  syncContacts?(syncToken: string | null): Promise<ContactSyncResult>;
  close(): Promise<void>;
}

export type RemoteAttendee = {
  address: string;
  name: string | null;
  role: "required" | "optional" | "resource" | "organizer";
  response: "accepted" | "declined" | "tentative" | "none";
};

export type RemoteCalendarEvent = {
  providerEventId: string;
  icalUid: string | null;
  subject: string;
  bodyHtml: string | null;
  location: string | null;
  /** Teams / Online-Meeting Join-URL */
  onlineMeetingUrl: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  allDay: boolean;
  organizerAddress: string | null;
  status: "confirmed" | "tentative" | "cancelled";
  myResponse: "accepted" | "declined" | "tentative" | "organizer" | "none" | null;
  reminderMinutes: number | null;
  attendees: RemoteAttendee[];
};

export type CalendarSyncChange =
  | { kind: "added" | "updated"; event: RemoteCalendarEvent }
  | { kind: "deleted"; providerEventId: string };

export type RemoteCalendarListItem = {
  providerCalendarId: string;
  name: string;
  color: string;
  isDefault: boolean;
  canEdit: boolean;
  ownerEmail: string | null;
};

export type RemoteCalendarGroup = {
  id: string;
  name: string;
  email: string | null;
};

/** Zweites Argument: anderer Kalender als der Postfach-Standard. */
export type CalendarSyncTarget = {
  providerCalendarId?: string | null;
  userEmail?: string | null;
  groupId?: string | null;
};

export type CalendarSyncResult = {
  changes: CalendarSyncChange[];
  syncToken: string;
  hasMore: boolean;
};

export type OutgoingCalendarEvent = {
  subject: string;
  bodyHtml?: string | null;
  location?: string | null;
  startsAt: Date;
  endsAt: Date;
  allDay?: boolean;
  reminderMinutes?: number | null;
  attendees?: Array<{ address: string; name?: string | null; optional?: boolean }>;
  /** Einladungen an Teilnehmer verschicken? */
  sendInvitations?: boolean;
  /** Graph: Teams-Onlinemeeting anlegen. */
  isOnlineMeeting?: boolean;
};

export type RemoteContact = {
  providerContactId: string;
  displayName: string;
  firstName: string | null;
  lastName: string | null;
  emails: string[];
  phones: string[];
  company: string | null;
  jobTitle: string | null;
};

export type ContactSyncChange =
  | { kind: "added" | "updated"; contact: RemoteContact }
  | { kind: "deleted"; providerContactId: string };

export type ContactSyncResult = {
  changes: ContactSyncChange[];
  syncToken: string;
  hasMore: boolean;
};
