import {
  resolveMailAccountSyncMode,
  type MailAccountProvider,
  type MailAccountSyncMode,
} from "./default-mail-sync-mode";
import type { MailAccount } from "./types";

function isMailAccountProvider(value: unknown): value is MailAccountProvider {
  return (
    value === "ews" ||
    value === "imap_smtp" ||
    value === "microsoft365_graph" ||
    value === "google_gmail"
  );
}

function isMailAccountSyncMode(value: unknown): value is MailAccountSyncMode {
  return value === "push" || value === "polling" || value === "manual";
}

const ACCOUNT_KINDS: ReadonlyArray<MailAccount["kind"]> = ["personal", "team", "shared"];

function isAccountKind(value: unknown): value is MailAccount["kind"] {
  return typeof value === "string" && ACCOUNT_KINDS.includes(value as MailAccount["kind"]);
}

/** Bildet das Konten-PATCH-JSON auf DB-Spalten ab. Credentials bleiben in der Route. */
export function buildMailAccountUpdate(
  body: Record<string, unknown>,
): { ok: true; update: Record<string, unknown> } | { ok: false; error: string } {
  const update: Record<string, unknown> = {};
  const stringFields: Record<string, string> = {
    displayName: "display_name",
    targetMailboxAddress: "target_mailbox_address",
    ewsUrl: "ews_url",
    imapHost: "imap_host",
    smtpHost: "smtp_host",
    signatureHtml: "signature_html",
    authMethod: "auth_method",
    syncMode: "sync_mode",
    status: "status",
  };
  for (const [key, column] of Object.entries(stringFields)) {
    if (key in body) update[column] = body[key] ?? null;
  }
  const boolFields: Record<string, string> = {
    imapTls: "imap_tls",
    smtpTls: "smtp_tls",
    allowSelfSigned: "allow_self_signed",
    syncEnabled: "sync_enabled",
    calendarSyncEnabled: "calendar_sync_enabled",
    contactsSyncEnabled: "contacts_sync_enabled",
  };
  for (const [key, column] of Object.entries(boolFields)) {
    if (key in body) update[column] = Boolean(body[key]);
  }
  if ("imapPort" in body) update.imap_port = body.imapPort ?? null;
  if ("smtpPort" in body) update.smtp_port = body.smtpPort ?? null;
  if ("kind" in body) {
    if (!isAccountKind(body.kind)) return { ok: false, error: "invalid kind" };
    update.kind = body.kind;
  }
  if ("emailAddress" in body) {
    const email = typeof body.emailAddress === "string" ? body.emailAddress.trim().toLowerCase() : "";
    update.email_address = email || null;
  }
  if ("provider" in body) update.provider = body.provider ?? null;

  if ("sync_mode" in update && isMailAccountProvider(body.provider) && isMailAccountSyncMode(update.sync_mode)) {
    update.sync_mode = resolveMailAccountSyncMode(body.provider, update.sync_mode);
  }

  if (body.provider === "microsoft365_graph" || body.provider === "google_gmail") {
    update.auth_method = "oauth";
  }

  return { ok: true, update };
}
