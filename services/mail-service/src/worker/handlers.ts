import type pg from "pg";

import type { MailServiceConfig } from "../config.js";
import { runInSavepoint, withTenant } from "../db/pool.js";
import { normalizeMimeMessage } from "../mime/ingest.js";
import { createProviderForAccount } from "../providers/factory.js";
import { mergeNormalizedAttachments } from "../providers/graph/graph-attachments.js";
import { renewAccountGraphSubscriptions } from "../providers/graph/graph-subscriptions.js";
import type { MailProvider, OutgoingMessage } from "../providers/provider.js";
import { enqueueJob, isPermanentSendFailure, type MailJob } from "../queue/queue.js";
import {
  ingestMessage,
  recomputeAccountFolderUnreadCounts,
  recomputeFolderUnreadCount,
  storeIngestedAttachments,
} from "../sync/ingest.js";
import {
  loadMailAccountNotifyUserIds,
  notifyInboundMailReceived,
  shouldNotifyInboundMail,
} from "../notifications/inbound-mail-notify.js";
import { notifySendFailed, type SendFailedNotice } from "../notifications/send-failed-notify.js";
import { notifyCalendarInviteReceived } from "../notifications/calendar-invite-notify.js";
import {
  applyCalendarChanges,
  ensureDefaultCalendar,
  syncAccountCalendars,
  syncIcsCalendars,
} from "../calendar/store.js";
import {
  handleMailboxFileSuggestRun,
  handleMessageFileSuggest,
} from "../ai/file-suggest-jobs.js";
import {
  attachmentStoragePath,
  downloadAttachmentBlob,
  MAIL_ATTACHMENTS_BUCKET,
  uploadAttachmentBlob,
} from "../storage/uploader.js";

function makeUploader(config: MailServiceConfig) {
  if (!config.storageUrl || !config.storageServiceKey) return null;
  const storage = { storageUrl: config.storageUrl, storageServiceKey: config.storageServiceKey };
  return {
    upload: (path: string, content: Buffer, contentType: string) =>
      uploadAttachmentBlob(storage, path, content, contentType),
    pathFor: attachmentStoragePath,
    bucket: MAIL_ATTACHMENTS_BUCKET,
  };
}

/**
 * Job-Handler des Workers. Jeder Handler laeuft tenant-scoped (withTenant).
 * Provider-Instanzen leben pro Job (kein Verbindungs-Caching in Phase 2).
 */

export type HandlerContext = {
  pool: pg.Pool;
  config: MailServiceConfig;
};

async function withProvider<T>(
  client: pg.PoolClient,
  config: MailServiceConfig,
  accountId: string,
  fn: (provider: MailProvider) => Promise<T>,
): Promise<T> {
  const provider = await createProviderForAccount(client, config, accountId);
  try {
    return await fn(provider);
  } finally {
    await provider.close();
  }
}

/** account.test — Verbindung pruefen, Status am Account setzen */
async function handleAccountTest(ctx: HandlerContext, job: MailJob): Promise<void> {
  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    try {
      await withProvider(client, ctx.config, job.account_id!, (provider) => provider.testConnection());
      await client.query(
        `UPDATE mail.email_accounts SET status = 'active', last_error = NULL WHERE id = $1`,
        [job.account_id],
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await client.query(
        `UPDATE mail.email_accounts SET status = 'error', last_error = $2 WHERE id = $1`,
        [job.account_id, message.slice(0, 2000)],
      );
      throw error;
    }
  });
}

/** account.sync_full — Ordner-Hierarchie synchronisieren, folder.sync-Jobs einreihen */
async function handleAccountSyncFull(ctx: HandlerContext, job: MailJob): Promise<void> {
  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const folders = await withProvider(client, ctx.config, job.account_id!, (provider) =>
      provider.listFolders(),
    );

    const { rows: logRows } = await client.query<{ id: string }>(
      `INSERT INTO mail.email_sync_logs (tenant_id, account_id, run_type, status)
       VALUES ($1, $2, 'hierarchy', 'running') RETURNING id`,
      [job.tenant_id, job.account_id],
    );

    let added = 0;
    const folderIds: Array<{ id: string; role: string }> = [];
    for (const folder of folders) {
      const { rows } = await client.query<{ id: string; inserted: boolean }>(
        `INSERT INTO mail.email_folders (tenant_id, account_id, role, name, path, provider_folder_id, unread_count, total_count)
         VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7,0),COALESCE($8,0))
         ON CONFLICT (account_id, provider_folder_id)
         DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role,
                       total_count = EXCLUDED.total_count
         RETURNING id, (xmax = 0) AS inserted`,
        [
          job.tenant_id,
          job.account_id,
          folder.role,
          folder.name,
          folder.providerFolderId,
          folder.providerFolderId,
          folder.unreadCount,
          folder.totalCount,
        ],
      );
      if (rows[0].inserted) added += 1;
      folderIds.push({ id: rows[0].id, role: folder.role });
    }

    // Eltern-Verweise in zweitem Pass aufloesen
    for (const folder of folders) {
      if (!folder.parentProviderFolderId) continue;
      await client.query(
        `UPDATE mail.email_folders child
            SET parent_id = parent.id
           FROM mail.email_folders parent
          WHERE child.account_id = $1 AND child.provider_folder_id = $2
            AND parent.account_id = $1 AND parent.provider_folder_id = $3`,
        [job.account_id, folder.providerFolderId, folder.parentProviderFolderId],
      );
    }

    await client.query(
      `UPDATE mail.email_sync_logs SET status = 'success', finished_at = now(), items_added = $2 WHERE id = $1`,
      [logRows[0].id, added],
    );

    if (job.account_id) {
      await recomputeAccountFolderUnreadCounts(client, job.account_id);
    }

    // Nachrichten-Sync je Ordner einreihen: Inbox/Sent zuerst, keine Dubletten
    for (const folder of folderIds) {
      const { rows: open } = await client.query(
        `SELECT 1 FROM mail.jobs
          WHERE job_type = 'folder.sync'
            AND status IN ('pending', 'running')
            AND account_id = $1
            AND (payload->>'folderId') = $2
          LIMIT 1`,
        [job.account_id, folder.id],
      );
      if (open.length > 0) continue;
      const priority = folder.role === "inbox" ? 10 : folder.role === "sent" ? 20 : 100;
      await enqueueJob(client, {
        tenantId: job.tenant_id,
        accountId: job.account_id,
        jobType: "folder.sync",
        payload: { folderId: folder.id },
        priority,
      });
    }

    await client.query(`UPDATE mail.email_accounts SET last_sync_at = now(), status = 'active' WHERE id = $1`, [
      job.account_id,
    ]);
  });
}

/** folder.sync — inkrementeller Nachrichten-Sync eines Ordners */
async function handleFolderSync(ctx: HandlerContext, job: MailJob): Promise<void> {
  const folderId = String(job.payload.folderId ?? "");
  if (!folderId) throw new Error("folder.sync requires payload.folderId");

  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const { rows: folderRows } = await client.query<{
      id: string;
      provider_folder_id: string;
      sync_token: string | null;
      role: string;
    }>(`SELECT id, provider_folder_id, sync_token, role FROM mail.email_folders WHERE id = $1`, [folderId]);
    if (folderRows.length === 0) throw new Error(`folder ${folderId} not found`);
    const folder = folderRows[0];

    const { rows: logRows } = await client.query<{ id: string }>(
      `INSERT INTO mail.email_sync_logs (tenant_id, account_id, folder_id, run_type, status)
       VALUES ($1, $2, $3, $4, 'running') RETURNING id`,
      [job.tenant_id, job.account_id, folderId, folder.sync_token ? "incremental" : "full"],
    );

    let added = 0;
    let updated = 0;
    let deleted = 0;

    await client.query("SAVEPOINT folder_sync_work");
    try {
      await withProvider(client, ctx.config, job.account_id!, async (provider) => {
        const result = await provider.syncFolder(folder.provider_folder_id, folder.sync_token);

        for (const change of result.changes) {
          if (change.kind === "deleted") {
            const res = await client.query(
              `DELETE FROM mail.email_messages WHERE account_id = $1 AND provider_message_id = $2`,
              [job.account_id, change.providerMessageId],
            );
            deleted += res.rowCount ?? 0;
            continue;
          }

          if (change.kind === "updated") {
            const res = await client.query(
              `UPDATE mail.email_messages SET is_read = COALESCE($3, is_read), is_flagged = COALESCE($4, is_flagged)
               WHERE account_id = $1 AND provider_message_id = $2`,
              [job.account_id, change.providerMessageId, change.isRead ?? null, change.isFlagged ?? null],
            );
            if ((res.rowCount ?? 0) > 0) {
              updated += 1;
              continue;
            }
            // Unbekannte "updated"-Nachricht -> wie added behandeln
          }

          const fetched = await provider.fetchMessage(folder.provider_folder_id, change.providerMessageId);
          const normalized = await normalizeMimeMessage(fetched.raw);
          let attachments = normalized.attachments;
          if (provider.listFileAttachments) {
            const graphAtts = await provider.listFileAttachments(change.providerMessageId);
            attachments = mergeNormalizedAttachments(normalized.attachments, graphAtts);
          }
          const direction = folder.role === "sent" || folder.role === "drafts" ? "outbound" : "inbound";
          const ingested = await ingestMessage(
            client,
            {
              tenantId: job.tenant_id,
              accountId: job.account_id!,
              folderId,
              providerMessageId: change.providerMessageId,
              conversationId: fetched.conversationId,
              isRead: change.isRead ?? fetched.isRead,
              isFlagged: change.isFlagged,
            },
            { ...normalized, attachments },
            direction,
          );
          if (ingested.isNew) {
            added += 1;
            if (
              shouldNotifyInboundMail({
                isNew: ingested.isNew,
                direction,
                folderRole: folder.role,
              })
            ) {
              await runInSavepoint(client, "inbound_notify", () =>
                notifyInboundMailReceived(client, {
                  tenantId: job.tenant_id,
                  accountId: job.account_id!,
                  messageId: ingested.messageId,
                  from: normalized.from?.name
                    ? `${normalized.from.name} <${normalized.from.address}>`
                    : (normalized.from?.address ?? null),
                  subject: normalized.subject ?? null,
                }),
              );
            }
            // Auto-Linking (Thread/Belegnummern/Absender/Domain/Regeln)
            if (direction === "inbound") {
              await enqueueJob(client, {
                tenantId: job.tenant_id,
                accountId: job.account_id,
                jobType: "message.autolink",
                payload: { messageId: ingested.messageId },
                priority: 120,
              });
            }
          }
          if (ingested.attachments.length > 0) {
            await storeIngestedAttachments(
              client,
              { tenantId: job.tenant_id, messageId: ingested.messageId },
              ingested.attachments,
              makeUploader(ctx.config),
              ctx.config.attachmentInlineLimitBytes,
            );
            // Oversize-Blobs separat nachladen
            if (
              ingested.attachments.some(
                (a) => !a.existingStoragePath && a.sizeBytes > ctx.config.attachmentInlineLimitBytes,
              )
            ) {
              await enqueueJob(client, {
                tenantId: job.tenant_id,
                accountId: job.account_id,
                jobType: "attachment.download",
                payload: {
                  messageId: ingested.messageId,
                  folderId,
                  providerMessageId: change.providerMessageId,
                },
                priority: 200,
              });
            }
          }
        }

        await client.query(`UPDATE mail.email_folders SET sync_token = $2 WHERE id = $1`, [
          folderId,
          result.syncToken,
        ]);
        await recomputeFolderUnreadCount(client, folderId);

        if (result.hasMore) {
          await enqueueJob(client, {
            tenantId: job.tenant_id,
            accountId: job.account_id,
            jobType: "folder.sync",
            payload: { folderId },
            priority: job.priority,
          });
        }
      });

      await client.query(
        `UPDATE mail.email_sync_logs SET status = 'success', finished_at = now(),
                items_added = $2, items_updated = $3, items_deleted = $4
         WHERE id = $1`,
        [logRows[0].id, added, updated, deleted],
      );
      await client.query("RELEASE SAVEPOINT folder_sync_work");
    } catch (error) {
      await client.query("ROLLBACK TO SAVEPOINT folder_sync_work").catch(() => undefined);
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("Graph sync token expired (410)")) {
        await client.query(`UPDATE mail.email_folders SET sync_token = NULL WHERE id = $1`, [folderId]);
        await enqueueJob(client, {
          tenantId: job.tenant_id,
          accountId: job.account_id,
          jobType: "folder.sync",
          payload: { folderId },
          priority: job.priority,
        });
      }
      await client.query(
        `UPDATE mail.email_sync_logs SET status = 'failed', finished_at = now(), error = $2 WHERE id = $1`,
        [logRows[0].id, message.slice(0, 2000)],
      );
      if (message.includes("Graph sync token expired (410)")) return;
      throw error;
    }
  });
}

/** message.send — ausgehende Nachricht via Provider versenden */
async function handleMessageSend(ctx: HandlerContext, job: MailJob): Promise<void> {
  const messageId = String(job.payload.messageId ?? "");
  if (!messageId) throw new Error("message.send requires payload.messageId");

  // Ein Versandfehler wird erst NACH dem Commit weitergeworfen: sonst rollte withTenant den
  // Fehlerstatus (send_status, send_error, Ereignis) wieder zurück, und niemand sähe den Grund.
  const failure = await withTenant(ctx.pool, job.tenant_id, async (client): Promise<SendFailure | null> => {
    const { rows: messageRows } = await client.query(
      `SELECT m.id, m.account_id, m.subject, m.body_html, m.body_text, m.in_reply_to, m.references_ids,
              m.send_status, a.email_address, a.display_name
         FROM mail.email_messages m
         JOIN mail.email_accounts a ON a.id = m.account_id
        WHERE m.id = $1`,
      [messageId],
    );
    if (messageRows.length === 0) throw new Error(`message ${messageId} not found`);
    const message = messageRows[0];
    if (message.send_status === "sent") return null; // idempotent

    const { rows: recipientRows } = await client.query(
      `SELECT kind, address, name FROM mail.email_recipients WHERE message_id = $1 ORDER BY position`,
      [messageId],
    );

    const pick = (kind: string) =>
      recipientRows.filter((r) => r.kind === kind).map((r) => ({ address: r.address, name: r.name }));

    // Auch Fehler beim Laden der Anhänge zählen als Versandfehler (mit sichtbarem Grund).
    try {
      // Anhaenge ausgehender Mails (z. B. Angebots-PDF) liegen bereits in der storage-api.
      const { rows: attachmentRows } = await client.query(
        `SELECT filename, content_type, content_id, is_inline, storage_bucket, storage_path
           FROM mail.email_attachments
          WHERE message_id = $1 AND storage_path IS NOT NULL
          ORDER BY created_at`,
        [messageId],
      );
      const attachments: NonNullable<OutgoingMessage["attachments"]> = [];
      if (attachmentRows.length > 0) {
        if (!ctx.config.storageUrl || !ctx.config.storageServiceKey) {
          throw new Error("message.send: Anhaenge vorhanden, aber STORAGE_URL/STORAGE_SERVICE_KEY fehlen");
        }
        const storage = { storageUrl: ctx.config.storageUrl, storageServiceKey: ctx.config.storageServiceKey };
        for (const att of attachmentRows) {
          attachments.push({
            filename: att.filename,
            contentType: att.content_type,
            content: await downloadAttachmentBlob(storage, att.storage_bucket ?? MAIL_ATTACHMENTS_BUCKET, att.storage_path),
            contentId: att.content_id,
            inline: att.is_inline,
          });
        }
      }

      const outgoing: OutgoingMessage = {
        from: { address: message.email_address, name: message.display_name },
        to: pick("to"),
        cc: pick("cc"),
        bcc: pick("bcc"),
        replyTo: pick("reply_to")[0]?.address ?? null,
        subject: message.subject,
        html: message.body_html,
        text: message.body_text,
        inReplyTo: message.in_reply_to,
        references: message.references_ids ?? [],
        attachments,
      };

      await client.query(`UPDATE mail.email_messages SET send_status = 'sending' WHERE id = $1`, [messageId]);

      const result = await withProvider(client, ctx.config, message.account_id, (provider) =>
        provider.sendMessage(outgoing),
      );
      await client.query(
        `UPDATE mail.email_messages
            SET send_status = 'sent', is_draft = false, sent_at = now(), send_error = NULL,
                internet_message_id = COALESCE($2, internet_message_id)
          WHERE id = $1`,
        [messageId, result.internetMessageId],
      );
      await client.query(
        `INSERT INTO mail.email_events (tenant_id, account_id, message_id, event_type, payload)
         VALUES ($1,$2,$3,'email_sent',$4)`,
        [job.tenant_id, message.account_id, messageId, JSON.stringify({ subject: message.subject })],
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const isFinalAttempt = job.attempts >= job.max_attempts || isPermanentSendFailure(job, error);
      await client.query(
        `UPDATE mail.email_messages
            SET send_status = $2, send_error = $3, send_attempts = send_attempts + 1
          WHERE id = $1`,
        [messageId, isFinalAttempt ? "failed" : "queued", errorMessage.slice(0, 2000)],
      );
      let notifyUserIds: string[] = [];
      if (isFinalAttempt) {
        await client.query(
          `INSERT INTO mail.email_events (tenant_id, account_id, message_id, event_type, payload)
           VALUES ($1,$2,$3,'mail_send_failed',$4)`,
          [job.tenant_id, message.account_id, messageId, JSON.stringify({ error: errorMessage.slice(0, 500) })],
        );
        notifyUserIds = await loadMailAccountNotifyUserIds(client, job.tenant_id, message.account_id).catch(() => []);
      }
      return {
        error,
        final: isFinalAttempt,
        notice: {
          tenantId: job.tenant_id,
          userIds: notifyUserIds,
          messageId,
          subject: message.subject,
          to: pick("to").map((r) => r.address),
          error: errorMessage,
        },
      };
    }
    return null;
  });

  if (!failure) return;
  if (failure.final) {
    await notifySendFailed(ctx.config, failure.notice).catch((notifyError) => {
      console.error(`[worker] Hinweis zu gescheitertem Versand ${messageId} nicht zugestellt: ${String(notifyError)}`);
    });
  }
  throw failure.error;
}

/**
 * message.save_draft — legt eine in Simplave vorbereitete Mail (z. B. Beleg mit PDF) als Entwurf
 * im Entwürfe-Ordner des Postfachs ab, damit sie in Outlook/Apple Mail am Handy und PC bereitliegt.
 * Danach wird die lokale Kopie entfernt; der Ordner-Sync holt den Entwurf aus dem Postfach.
 */
async function handleMessageSaveDraft(ctx: HandlerContext, job: MailJob): Promise<void> {
  const messageId = String(job.payload.messageId ?? "");
  if (!messageId) throw new Error("message.save_draft requires payload.messageId");

  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const { rows: messageRows } = await client.query(
      `SELECT m.id, m.account_id, m.subject, m.body_html, m.body_text, a.email_address, a.display_name
         FROM mail.email_messages m
         JOIN mail.email_accounts a ON a.id = m.account_id
        WHERE m.id = $1`,
      [messageId],
    );
    if (messageRows.length === 0) return; // schon abgelegt und entfernt (idempotent)
    const message = messageRows[0];

    const { rows: recipientRows } = await client.query(
      `SELECT kind, address, name FROM mail.email_recipients WHERE message_id = $1 ORDER BY position`,
      [messageId],
    );
    const pick = (kind: string) =>
      recipientRows.filter((r) => r.kind === kind).map((r) => ({ address: r.address, name: r.name }));

    const { rows: attachmentRows } = await client.query(
      `SELECT filename, content_type, content_id, is_inline, storage_bucket, storage_path
         FROM mail.email_attachments
        WHERE message_id = $1 AND storage_path IS NOT NULL
        ORDER BY created_at`,
      [messageId],
    );
    const attachments: NonNullable<OutgoingMessage["attachments"]> = [];
    if (attachmentRows.length > 0) {
      if (!ctx.config.storageUrl || !ctx.config.storageServiceKey) {
        throw new Error("message.save_draft: Anhaenge vorhanden, aber STORAGE_URL/STORAGE_SERVICE_KEY fehlen");
      }
      const storage = { storageUrl: ctx.config.storageUrl, storageServiceKey: ctx.config.storageServiceKey };
      for (const att of attachmentRows) {
        attachments.push({
          filename: att.filename,
          contentType: att.content_type,
          content: await downloadAttachmentBlob(storage, att.storage_bucket ?? MAIL_ATTACHMENTS_BUCKET, att.storage_path),
          contentId: att.content_id,
          inline: att.is_inline,
        });
      }
    }

    const outgoing: OutgoingMessage = {
      from: { address: message.email_address, name: message.display_name },
      to: pick("to"),
      cc: pick("cc"),
      bcc: pick("bcc"),
      subject: message.subject,
      html: message.body_html,
      text: message.body_text,
      attachments,
    };

    await withProvider(client, ctx.config, message.account_id, async (provider) => {
      if (!provider.saveDraft) throw new Error("Dieses Postfach unterstützt keine Entwürfe");
      return provider.saveDraft(outgoing);
    });
    await client.query(`DELETE FROM mail.email_messages WHERE id = $1`, [messageId]);
    // Entwürfe-Ordner zeitnah synchronisieren, damit der Entwurf auch in Simplave erscheint.
    const { rows: draftFolders } = await client.query(
      `SELECT id FROM mail.email_folders WHERE account_id = $1 AND role = 'drafts' LIMIT 1`,
      [message.account_id],
    );
    if (draftFolders[0]) {
      await enqueueJob(client, {
        tenantId: job.tenant_id,
        accountId: message.account_id,
        jobType: "folder.sync",
        payload: { folderId: draftFolders[0].id },
        priority: 50,
      });
    }
  });
}

type SendFailure = { error: unknown; final: boolean; notice: SendFailedNotice };

/** attachment.download — Oversize-Blobs nachladen (re-fetch der Rohnachricht) */
async function handleAttachmentDownload(ctx: HandlerContext, job: MailJob): Promise<void> {
  const messageId = String(job.payload.messageId ?? "");
  const folderId = String(job.payload.folderId ?? "");
  const providerMessageId = String(job.payload.providerMessageId ?? "");
  if (!messageId || !providerMessageId) throw new Error("attachment.download requires messageId/providerMessageId");

  const uploader = makeUploader(ctx.config);
  if (!uploader) return; // Storage nicht konfiguriert — pending lassen

  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const { rows: folderRows } = await client.query<{ provider_folder_id: string }>(
      `SELECT provider_folder_id FROM mail.email_folders WHERE id = $1`,
      [folderId],
    );
    const providerFolderId = folderRows[0]?.provider_folder_id ?? "";

    const { rows: pendingRows } = await client.query<{
      id: string;
      filename: string;
      content_id: string | null;
      sha256: string | null;
      size_bytes: number;
    }>(
      `SELECT id, filename, content_id, sha256, size_bytes FROM mail.email_attachments
        WHERE message_id = $1 AND download_status = 'pending'`,
      [messageId],
    );
    if (pendingRows.length === 0) return;

    await withProvider(client, ctx.config, job.account_id!, async (provider) => {
      const fetched = await provider.fetchMessage(providerFolderId, providerMessageId);
      const normalized = await normalizeMimeMessage(fetched.raw);

      for (const pending of pendingRows) {
        const match = normalized.attachments.find(
          (a) =>
            (pending.content_id && a.contentId === pending.content_id) ||
            (a.filename === pending.filename && a.sizeBytes === pending.size_bytes),
        );
        if (!match) {
          await client.query(`UPDATE mail.email_attachments SET download_status = 'failed' WHERE id = $1`, [
            pending.id,
          ]);
          continue;
        }
        const path = uploader.pathFor(job.tenant_id, messageId, pending.id);
        await uploader.upload(path, match.content, match.contentType);
        await client.query(
          `UPDATE mail.email_attachments SET storage_bucket = $2, storage_path = $3, download_status = 'stored' WHERE id = $1`,
          [pending.id, uploader.bucket, path],
        );
      }
    });
  });
}

/** message.set_flags — Gelesen-/Flag-Status zum Provider spiegeln */
async function handleMessageSetFlags(ctx: HandlerContext, job: MailJob): Promise<void> {
  const messageId = String(job.payload.messageId ?? "");
  if (!messageId) throw new Error("message.set_flags requires payload.messageId");
  const isRead = job.payload.isRead as boolean | undefined;
  const isFlagged = job.payload.isFlagged as boolean | undefined;

  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const { rows } = await client.query<{
      provider_message_id: string | null;
      provider_folder_id: string | null;
    }>(
      `SELECT m.provider_message_id, f.provider_folder_id
         FROM mail.email_messages m
         LEFT JOIN mail.email_folders f ON f.id = m.folder_id
        WHERE m.id = $1`,
      [messageId],
    );
    const row = rows[0];
    if (!row?.provider_message_id) return; // lokale Nachricht (Draft) — nichts zu spiegeln

    await withProvider(client, ctx.config, job.account_id!, async (provider) => {
      if (typeof isRead === "boolean" && provider.setRead) {
        await provider.setRead(row.provider_folder_id ?? "", row.provider_message_id!, isRead);
      }
      if (typeof isFlagged === "boolean" && provider.setFlagged) {
        await provider.setFlagged(row.provider_folder_id ?? "", row.provider_message_id!, isFlagged);
      }
    });
  });
}

/** message.move — Nachricht in anderen Ordner verschieben (Provider + DB) */
async function handleMessageMove(ctx: HandlerContext, job: MailJob): Promise<void> {
  const messageId = String(job.payload.messageId ?? "");
  const targetFolderId = String(job.payload.targetFolderId ?? "");
  if (!messageId || !targetFolderId) throw new Error("message.move requires messageId/targetFolderId");

  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const { rows } = await client.query<{
      provider_message_id: string | null;
      source_provider_folder_id: string | null;
      target_provider_folder_id: string | null;
    }>(
      `SELECT m.provider_message_id,
              src.provider_folder_id AS source_provider_folder_id,
              dst.provider_folder_id AS target_provider_folder_id
         FROM mail.email_messages m
         LEFT JOIN mail.email_folders src ON src.id = m.folder_id
         JOIN mail.email_folders dst ON dst.id = $2
        WHERE m.id = $1`,
      [messageId, targetFolderId],
    );
    const row = rows[0];
    if (!row) throw new Error(`message ${messageId} or folder ${targetFolderId} not found`);

    let newProviderMessageId = row.provider_message_id;
    if (row.provider_message_id && row.target_provider_folder_id) {
      await withProvider(client, ctx.config, job.account_id!, async (provider) => {
        if (provider.moveMessage) {
          newProviderMessageId = await provider.moveMessage(
            row.provider_message_id!,
            row.source_provider_folder_id ?? "",
            row.target_provider_folder_id!,
          );
        }
      });
    }

    await client.query(
      `UPDATE mail.email_messages SET folder_id = $2, provider_message_id = $3 WHERE id = $1`,
      [messageId, targetFolderId, newProviderMessageId],
    );
  });
}

/** message.delete — Nachricht loeschen (Provider: in Papierkorb; DB: Row entfernen) */
async function handleMessageDelete(ctx: HandlerContext, job: MailJob): Promise<void> {
  const messageId = String(job.payload.messageId ?? "");
  if (!messageId) throw new Error("message.delete requires payload.messageId");

  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const { rows } = await client.query<{
      provider_message_id: string | null;
      provider_folder_id: string | null;
    }>(
      `SELECT m.provider_message_id, f.provider_folder_id
         FROM mail.email_messages m
         LEFT JOIN mail.email_folders f ON f.id = m.folder_id
        WHERE m.id = $1`,
      [messageId],
    );
    const row = rows[0];
    if (!row) return;

    if (row.provider_message_id) {
      await withProvider(client, ctx.config, job.account_id!, async (provider) => {
        if (provider.deleteMessage) {
          await provider.deleteMessage(row.provider_folder_id ?? "", row.provider_message_id!);
        }
      });
    }
    await client.query(`DELETE FROM mail.email_messages WHERE id = $1`, [messageId]);
  });
}

/** Meta-Ordner-Row (role calendar/contacts) als Traeger des Sync-Tokens. */
async function ensureMetaFolder(
  client: Parameters<Parameters<typeof withTenant>[2]>[0],
  tenantId: string,
  accountId: string,
  role: "calendar" | "contacts",
): Promise<{ id: string; sync_token: string | null }> {
  const { rows } = await client.query<{ id: string; sync_token: string | null }>(
    `INSERT INTO mail.email_folders (tenant_id, account_id, role, name, provider_folder_id, is_selectable)
     VALUES ($1, $2, $3::mail.folder_role, initcap($3::text), '__' || $3::text || '__', false)
     ON CONFLICT (account_id, provider_folder_id)
     DO UPDATE SET role = EXCLUDED.role
     RETURNING id, sync_token`,
    [tenantId, accountId, role],
  );
  return rows[0];
}

/** calendar.sync — Termine vom Provider einlesen (inkrementell) */
async function handleCalendarSync(ctx: HandlerContext, job: MailJob): Promise<void> {
  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const meta = await ensureMetaFolder(client, job.tenant_id, job.account_id!, "calendar");

    const { rows: logRows } = await client.query<{ id: string }>(
      `INSERT INTO mail.email_sync_logs (tenant_id, account_id, folder_id, run_type, status)
       VALUES ($1, $2, $3, 'calendar', 'running') RETURNING id`,
      [job.tenant_id, job.account_id, meta.id],
    );

    let added = 0;
    let updated = 0;
    let deleted = 0;
    try {
      const calendar = await ensureDefaultCalendar(
        client,
        job.tenant_id,
        job.account_id!,
        meta.sync_token,
      );
      await withProvider(client, ctx.config, job.account_id!, async (provider) => {
        if (!provider.syncCalendar) return;
        const result = await provider.syncCalendar(calendar.syncToken ?? meta.sync_token);
        const applied = await applyCalendarChanges(client, {
          tenantId: job.tenant_id,
          accountId: job.account_id!,
          calendarId: calendar.id,
          changes: result.changes,
        });
        added += applied.added;
        updated += applied.updated;
        deleted += applied.deleted;
        for (const inserted of applied.insertedIds) {
          await client.query(
            `INSERT INTO mail.email_events (tenant_id, account_id, event_type, payload)
             VALUES ($1,$2,'calendar_event_synced',$3)`,
            [job.tenant_id, job.account_id, JSON.stringify({ event_id: inserted.id, subject: inserted.event.subject })],
          );
          await runInSavepoint(client, "calendar_notify", () =>
            notifyCalendarInviteReceived(client, {
              tenantId: job.tenant_id,
              accountId: job.account_id!,
              eventId: inserted.id,
              subject: inserted.event.subject ?? null,
              myResponse: inserted.event.myResponse ?? null,
              organizerAddress: inserted.event.organizerAddress ?? null,
            }),
          );
        }

        await client.query(`UPDATE mail.email_folders SET sync_token = $2 WHERE id = $1`, [
          meta.id,
          result.syncToken,
        ]);
        await client.query(
          `UPDATE mail.calendars SET sync_token = $2, last_synced_at = now() WHERE id = $1`,
          [calendar.id, result.syncToken],
        );

        const extra = await syncAccountCalendars(client, provider, {
          tenantId: job.tenant_id,
          accountId: job.account_id!,
          defaultCalendarId: calendar.id,
        });
        added += extra.added;
        updated += extra.updated;
        deleted += extra.deleted;
        for (const inserted of extra.insertedIds) {
          await runInSavepoint(client, "calendar_notify_extra", () =>
            notifyCalendarInviteReceived(client, {
              tenantId: job.tenant_id,
              accountId: job.account_id!,
              eventId: inserted.id,
              subject: inserted.event.subject ?? null,
              myResponse: inserted.event.myResponse ?? null,
              organizerAddress: inserted.event.organizerAddress ?? null,
            }),
          );
        }

        if (result.hasMore || extra.hasMore) {
          await enqueueJob(client, {
            tenantId: job.tenant_id,
            accountId: job.account_id,
            jobType: "calendar.sync",
            priority: job.priority,
          });
        }
      });
      await syncIcsCalendars(client, job.tenant_id);

      await client.query(
        `UPDATE mail.email_sync_logs SET status = 'success', finished_at = now(),
                items_added = $2, items_updated = $3, items_deleted = $4 WHERE id = $1`,
        [logRows[0].id, added, updated, deleted],
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await client.query(
        `UPDATE mail.email_sync_logs SET status = 'failed', finished_at = now(), error = $2 WHERE id = $1`,
        [logRows[0].id, message.slice(0, 2000)],
      );
      if (message.includes("Graph sync token expired (410)")) {
        // Microsoft hat den gemerkten Stand verworfen: komplett neu laden statt endlos zu scheitern.
        await client.query(`UPDATE mail.email_folders SET sync_token = NULL WHERE id = $1`, [meta.id]);
        await client.query(
          `UPDATE mail.calendars SET sync_token = NULL WHERE account_id = $1 AND is_default`,
          [job.account_id],
        );
        await enqueueJob(client, {
          tenantId: job.tenant_id,
          accountId: job.account_id,
          jobType: "calendar.sync",
          priority: job.priority,
        });
        return;
      }
      throw error;
    }
  });
}

/** calendar.push — ERP-seitige Termin-Aenderungen zum Provider spiegeln */
async function handleCalendarPush(ctx: HandlerContext, job: MailJob): Promise<void> {
  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const { rows: pendingEvents } = await client.query(
      `SELECT id, provider_event_id, subject, body_html, location, online_meeting_url, starts_at, ends_at, all_day,
              reminder_minutes, send_invitations, pending_push
         FROM mail.calendar_events
        WHERE account_id = $1 AND pending_push IS NOT NULL
        ORDER BY updated_at
        LIMIT 25`,
      [job.account_id],
    );
    if (pendingEvents.length === 0) return;

    await withProvider(client, ctx.config, job.account_id!, async (provider) => {
      for (const event of pendingEvents) {
        const { rows: attendeeRows } = await client.query(
          `SELECT address, name, role FROM mail.calendar_attendees WHERE event_id = $1`,
          [event.id],
        );
        const outgoing = {
          subject: event.subject,
          bodyHtml: event.body_html,
          location: event.location,
          startsAt: new Date(event.starts_at),
          endsAt: new Date(event.ends_at),
          allDay: event.all_day,
          reminderMinutes: event.reminder_minutes,
          attendees: attendeeRows.map((a) => ({
            address: a.address,
            name: a.name,
            optional: a.role === "optional",
          })),
          sendInvitations: Boolean(event.send_invitations) && attendeeRows.length > 0,
          isOnlineMeeting: event.online_meeting_url === "pending-teams",
        };

        if (event.pending_push === "delete") {
          if (event.provider_event_id && provider.deleteCalendarEvent) {
            await provider.deleteCalendarEvent(event.provider_event_id);
          }
          await client.query(`DELETE FROM mail.calendar_events WHERE id = $1`, [event.id]);
        } else if (event.pending_push === "create" || !event.provider_event_id) {
          if (provider.createCalendarEvent) {
            const created = await provider.createCalendarEvent(outgoing);
            await client.query(
              `UPDATE mail.calendar_events SET provider_event_id = $2, pending_push = NULL, last_synced_at = now() WHERE id = $1`,
              [event.id, created.providerEventId],
            );
          }
        } else if (provider.updateCalendarEvent) {
          await provider.updateCalendarEvent(event.provider_event_id, outgoing);
          await client.query(
            `UPDATE mail.calendar_events SET pending_push = NULL, last_synced_at = now() WHERE id = $1`,
            [event.id],
          );
        }
      }
    });
  });
}

/** contacts.sync — Kontakte einlesen + CRM-Matching via RPC */
async function handleContactsSync(ctx: HandlerContext, job: MailJob): Promise<void> {
  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    const meta = await ensureMetaFolder(client, job.tenant_id, job.account_id!, "contacts");

    const { rows: logRows } = await client.query<{ id: string }>(
      `INSERT INTO mail.email_sync_logs (tenant_id, account_id, folder_id, run_type, status)
       VALUES ($1, $2, $3, 'contacts', 'running') RETURNING id`,
      [job.tenant_id, job.account_id, meta.id],
    );

    let added = 0;
    let updated = 0;
    let deleted = 0;
    try {
      await withProvider(client, ctx.config, job.account_id!, async (provider) => {
        if (!provider.syncContacts) return;
        const result = await provider.syncContacts(meta.sync_token);

        for (const change of result.changes) {
          if (change.kind === "deleted") {
            const res = await client.query(
              `DELETE FROM mail.contacts WHERE account_id = $1 AND provider_contact_id = $2`,
              [job.account_id, change.providerContactId],
            );
            deleted += res.rowCount ?? 0;
            continue;
          }
          const contact = change.contact;
          const { rows } = await client.query<{ inserted: boolean }>(
            `INSERT INTO mail.contacts (
               tenant_id, account_id, provider_contact_id, display_name, first_name, last_name,
               emails, phones, company, job_title, last_synced_at
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, now())
             ON CONFLICT (account_id, provider_contact_id) WHERE provider_contact_id IS NOT NULL
             DO UPDATE SET display_name = EXCLUDED.display_name, first_name = EXCLUDED.first_name,
               last_name = EXCLUDED.last_name, emails = EXCLUDED.emails, phones = EXCLUDED.phones,
               company = EXCLUDED.company, job_title = EXCLUDED.job_title, last_synced_at = now()
             RETURNING (xmax = 0) AS inserted`,
            [
              job.tenant_id,
              job.account_id,
              contact.providerContactId,
              contact.displayName,
              contact.firstName,
              contact.lastName,
              JSON.stringify(contact.emails),
              JSON.stringify(contact.phones),
              contact.company,
              contact.jobTitle,
            ],
          );
          if (rows[0]?.inserted) added += 1;
          else updated += 1;
        }

        await client.query(`UPDATE mail.email_folders SET sync_token = $2 WHERE id = $1`, [
          meta.id,
          result.syncToken,
        ]);
        if (result.hasMore) {
          await enqueueJob(client, {
            tenantId: job.tenant_id,
            accountId: job.account_id,
            jobType: "contacts.sync",
            priority: job.priority,
          });
        }
      });

      // CRM-Matching (SECURITY DEFINER — liest finance/crm, mail_service selbst nicht)
      await client.query(`SELECT mail.match_contacts($1)`, [job.account_id]);

      await client.query(
        `UPDATE mail.email_sync_logs SET status = 'success', finished_at = now(),
                items_added = $2, items_updated = $3, items_deleted = $4 WHERE id = $1`,
        [logRows[0].id, added, updated, deleted],
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await client.query(
        `UPDATE mail.email_sync_logs SET status = 'failed', finished_at = now(), error = $2 WHERE id = $1`,
        [logRows[0].id, message.slice(0, 2000)],
      );
      throw error;
    }
  });
}

/** graph.subscription_renew — Microsoft Graph Webhook-Abos anlegen/erneuern */
async function handleGraphSubscriptionRenew(ctx: HandlerContext, job: MailJob): Promise<void> {
  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    await renewAccountGraphSubscriptions(client, ctx.config, job.account_id!);
  });
}

/** message.autolink — Auto-Linking via SECURITY-DEFINER-RPC (Cross-Schema in der DB) */
async function handleMessageAutolink(ctx: HandlerContext, job: MailJob): Promise<void> {
  const messageId = String(job.payload.messageId ?? "");
  if (!messageId) throw new Error("message.autolink requires payload.messageId");
  await withTenant(ctx.pool, job.tenant_id, async (client) => {
    await client.query(`SELECT mail.autolink_message($1)`, [messageId]);
  });
}

export const JOB_HANDLERS: Record<string, (ctx: HandlerContext, job: MailJob) => Promise<void>> = {
  "account.test": handleAccountTest,
  "account.sync_full": handleAccountSyncFull,
  "folder.sync": handleFolderSync,
  "message.send": handleMessageSend,
  "message.save_draft": handleMessageSaveDraft,
  "attachment.download": handleAttachmentDownload,
  "message.set_flags": handleMessageSetFlags,
  "message.move": handleMessageMove,
  "message.delete": handleMessageDelete,
  "message.autolink": handleMessageAutolink,
  "calendar.sync": handleCalendarSync,
  "calendar.push": handleCalendarPush,
  "contacts.sync": handleContactsSync,
  "graph.subscription_renew": handleGraphSubscriptionRenew,
  "mailbox.file_suggest_run": handleMailboxFileSuggestRun,
  "message.file_suggest": handleMessageFileSuggest,
};
