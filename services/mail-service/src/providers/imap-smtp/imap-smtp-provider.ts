import { ImapFlow, type ListResponse } from "imapflow";
import nodemailer from "nodemailer";

import { buildRawMime } from "../../mime/compose.js";
import {
  ProviderError,
  type AccountConfig,
  type FetchedMessage,
  type FolderRole,
  type FolderSyncResult,
  type MailProvider,
  type OutgoingMessage,
  type RemoteFolder,
  type SendResult,
  type SyncChange,
} from "../provider.js";

/**
 * Generisches IMAP/SMTP (ImapFlow + Nodemailer).
 * Sync-Token-Format: "<uidvalidity>:<uidnext>" — bei uidvalidity-Wechsel Voll-Resync.
 * providerFolderId = IMAP-Pfad, providerMessageId = "<uidvalidity>:<uid>".
 */

function mapImapError(error: unknown): ProviderError {
  const message = error instanceof Error ? error.message : String(error);
  if (/auth|login|credentials|535/i.test(message)) {
    return new ProviderError(`IMAP/SMTP auth failed: ${message}`, "auth_failed", false);
  }
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ECONNRESET|certificate|TLS/i.test(message)) {
    return new ProviderError(`IMAP/SMTP connection failed: ${message}`, "connection_failed", true);
  }
  return new ProviderError(`IMAP/SMTP error: ${message}`, "unknown", true);
}

function roleForImapFolder(info: ListResponse): FolderRole {
  const flags = info.specialUse ?? "";
  switch (flags) {
    case "\\Inbox":
      return "inbox";
    case "\\Sent":
      return "sent";
    case "\\Drafts":
      return "drafts";
    case "\\Trash":
      return "trash";
    case "\\Junk":
      return "spam";
    case "\\Archive":
      return "archive";
    default:
      return info.path.toUpperCase() === "INBOX" ? "inbox" : "custom";
  }
}

function parseSyncToken(token: string | null): { uidValidity: bigint; uidNext: number } | null {
  if (!token) return null;
  const [validity, next] = token.split(":");
  if (!validity || !next) return null;
  return { uidValidity: BigInt(validity), uidNext: Number(next) };
}

export class ImapSmtpProvider implements MailProvider {
  readonly kind = "imap_smtp" as const;
  private client: ImapFlow | null = null;

  constructor(private readonly account: AccountConfig) {
    if (!account.imapHost || !account.smtpHost) {
      throw new ProviderError("IMAP/SMTP host missing", "invalid_config", false);
    }
    if (!account.username || !account.password) {
      throw new ProviderError("IMAP/SMTP credentials missing", "invalid_config", false);
    }
  }

  private async getClient(): Promise<ImapFlow> {
    if (this.client?.usable) return this.client;
    const client = new ImapFlow({
      host: this.account.imapHost!,
      port: this.account.imapPort ?? 993,
      secure: this.account.imapTls ?? true,
      auth: { user: this.account.username!, pass: this.account.password! },
      tls: this.account.allowSelfSigned ? { rejectUnauthorized: false } : undefined,
      logger: false,
    });
    try {
      await client.connect();
    } catch (error) {
      throw mapImapError(error);
    }
    this.client = client;
    return client;
  }

  private smtpTransport() {
    return nodemailer.createTransport({
      host: this.account.smtpHost!,
      port: this.account.smtpPort ?? 465,
      secure: this.account.smtpTls ?? true,
      auth: { user: this.account.username!, pass: this.account.password! },
      tls: this.account.allowSelfSigned ? { rejectUnauthorized: false } : undefined,
    });
  }

  async testConnection(): Promise<void> {
    const client = await this.getClient();
    await client.noop();
    try {
      await this.smtpTransport().verify();
    } catch (error) {
      throw mapImapError(error);
    }
  }

  async listFolders(): Promise<RemoteFolder[]> {
    try {
      const client = await this.getClient();
      const list = await client.list();
      return list.map((info) => ({
        providerFolderId: info.path,
        parentProviderFolderId: info.parentPath || null,
        name: info.name,
        role: roleForImapFolder(info),
      }));
    } catch (error) {
      throw mapImapError(error);
    }
  }

  async syncFolder(providerFolderId: string, syncToken: string | null): Promise<FolderSyncResult> {
    try {
      const client = await this.getClient();
      const lock = await client.getMailboxLock(providerFolderId);
      try {
        const mailbox = client.mailbox;
        if (!mailbox || typeof mailbox === "boolean") {
          throw new ProviderError("IMAP mailbox open failed", "unknown", true);
        }
        const uidValidity = mailbox.uidValidity ?? 0n;
        const uidNext = mailbox.uidNext ?? 1;

        const previous = parseSyncToken(syncToken);
        const changes: SyncChange[] = [];

        // uidvalidity-Wechsel oder Erst-Sync: alles als "added" melden
        const fromUid = previous && previous.uidValidity === uidValidity ? previous.uidNext : 1;

        if (uidNext > fromUid) {
          const range = `${fromUid}:${uidNext - 1}`;
          for await (const msg of client.fetch(
            { uid: range },
            { uid: true, flags: true },
            { uid: true },
          )) {
            changes.push({
              kind: "added",
              providerMessageId: `${uidValidity}:${msg.uid}`,
              isRead: msg.flags?.has("\\Seen") ?? false,
              isFlagged: msg.flags?.has("\\Flagged") ?? false,
            });
          }
        }

        return {
          changes,
          syncToken: `${uidValidity}:${uidNext}`,
          hasMore: false,
        };
      } finally {
        lock.release();
      }
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw mapImapError(error);
    }
  }

  async fetchMessage(providerFolderId: string, providerMessageId: string): Promise<FetchedMessage> {
    try {
      const client = await this.getClient();
      const [, uid] = providerMessageId.split(":");
      const lock = await client.getMailboxLock(providerFolderId);
      try {
        const download = await client.download(uid, undefined, { uid: true });
        if (!download?.content) {
          throw new ProviderError("IMAP message not found", "not_found", false);
        }
        const chunks: Buffer[] = [];
        for await (const chunk of download.content) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        return { providerMessageId, raw: Buffer.concat(chunks) };
      } finally {
        lock.release();
      }
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw mapImapError(error);
    }
  }

  async sendMessage(outgoing: OutgoingMessage): Promise<SendResult> {
    try {
      const raw = await buildRawMime(outgoing);
      const transport = this.smtpTransport();
      const info = await transport.sendMail({
        envelope: {
          from: outgoing.from.address,
          to: [
            ...outgoing.to.map((r) => r.address),
            ...(outgoing.cc ?? []).map((r) => r.address),
            ...(outgoing.bcc ?? []).map((r) => r.address),
          ],
        },
        raw,
      });

      // Kopie in "Gesendet" ablegen (viele Server machen das nicht selbst)
      try {
        const client = await this.getClient();
        const folders = await client.list();
        const sent = folders.find((f) => f.specialUse === "\\Sent");
        if (sent) {
          await client.append(sent.path, raw, ["\\Seen"]);
        }
      } catch {
        // Sent-Append ist best effort — Versand war erfolgreich
      }

      return { providerMessageId: null, internetMessageId: info.messageId ?? null };
    } catch (error) {
      const mapped = mapImapError(error);
      if (mapped.code === "unknown") {
        throw new ProviderError(mapped.message, "send_rejected", mapped.retryable);
      }
      throw mapped;
    }
  }

  async saveDraft(outgoing: OutgoingMessage): Promise<SendResult> {
    try {
      const raw = await buildRawMime(outgoing, { "X-Unsent": "1" });
      const client = await this.getClient();
      const folders = await client.list();
      const drafts =
        folders.find((f) => f.specialUse === "\\Drafts") ??
        folders.find((f) => /^(drafts|entw(ü|ue)rfe|черновики)$/i.test(f.name));
      if (!drafts) throw new ProviderError("Kein Entwürfe-Ordner im Postfach gefunden", "not_found", false);
      await client.append(drafts.path, raw, ["\\Draft", "\\Seen"]);
      return { providerMessageId: null, internetMessageId: null };
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw mapImapError(error);
    }
  }

  async setRead(providerFolderId: string, providerMessageId: string, read: boolean): Promise<void> {
    try {
      const client = await this.getClient();
      const [, uid] = providerMessageId.split(":");
      const lock = await client.getMailboxLock(providerFolderId);
      try {
        if (read) await client.messageFlagsAdd({ uid }, ["\\Seen"], { uid: true });
        else await client.messageFlagsRemove({ uid }, ["\\Seen"], { uid: true });
      } finally {
        lock.release();
      }
    } catch (error) {
      throw mapImapError(error);
    }
  }

  /**
   * IMAP IDLE auf der INBOX ueber eine dedizierte Verbindung.
   * ImapFlow idled automatisch, solange die Mailbox geoeffnet ist und keine
   * Kommandos laufen; 'exists'/'expunge'/'flags' feuern bei Aenderungen.
   */
  async subscribePush(
    onChange: () => void,
    onError: (error: Error) => void,
  ): Promise<() => Promise<void>> {
    const idleClient = new ImapFlow({
      host: this.account.imapHost!,
      port: this.account.imapPort ?? 993,
      secure: this.account.imapTls ?? true,
      auth: { user: this.account.username!, pass: this.account.password! },
      tls: this.account.allowSelfSigned ? { rejectUnauthorized: false } : undefined,
      logger: false,
    });
    idleClient.on("error", (err: Error) => onError(err));
    idleClient.on("close", () => onError(new Error("IMAP IDLE connection closed")));
    idleClient.on("exists", () => onChange());
    idleClient.on("expunge", () => onChange());
    idleClient.on("flags", () => onChange());

    try {
      await idleClient.connect();
      await idleClient.mailboxOpen("INBOX");
    } catch (error) {
      throw mapImapError(error);
    }

    return async () => {
      await idleClient.logout().catch(() => undefined);
    };
  }

  async close(): Promise<void> {
    if (this.client) {
      await this.client.logout().catch(() => undefined);
      this.client = null;
    }
  }
}
