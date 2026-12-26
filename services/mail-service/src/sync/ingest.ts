import { createHash } from "node:crypto";

import type pg from "pg";

import type { NormalizedMessage } from "../mime/ingest.js";

/**
 * Schreibt eine normalisierte Nachricht in mail.* (tenant-scoped Client).
 * Idempotent ueber unique(account_id, provider_message_id).
 * Threading Phase 2: nur Provider-ConversationId; RFC-5322-Threading folgt in Phase 3.
 */

export type IngestParams = {
  tenantId: string;
  accountId: string;
  folderId: string | null;
  providerMessageId: string;
  conversationId?: string | null;
  isRead?: boolean;
  isFlagged?: boolean;
};

export function normalizeSubject(subject: string): string {
  return subject.replace(/^((re|aw|fwd?|wg)\s*(\[\d+\])?\s*:\s*)+/i, "").trim().toLowerCase();
}

/**
 * Thread-Aufloesung in drei Stufen:
 * 1. Provider-ConversationId (EWS/Graph/Gmail)
 * 2. RFC 5322: In-Reply-To/References gegen internet_message_id
 * 3. Normalisiertes Subject + gemeinsamer Teilnehmer binnen 30 Tagen
 * Fallback: neuer Thread.
 */
async function resolveThreadId(
  client: pg.PoolClient,
  params: IngestParams,
  normalized: NormalizedMessage,
): Promise<string> {
  const subjectNormalized = normalizeSubject(normalized.subject);
  const messageDate = normalized.date ?? new Date();

  // Stufe 1: Provider-ConversationId (upsert)
  if (params.conversationId) {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO mail.email_threads (tenant_id, account_id, provider_conversation_id, subject_normalized, first_message_at, last_message_at)
       VALUES ($1, $2, $3, $4, $5, $5)
       ON CONFLICT (account_id, provider_conversation_id) WHERE provider_conversation_id IS NOT NULL
       DO UPDATE SET last_message_at = GREATEST(mail.email_threads.last_message_at, EXCLUDED.last_message_at)
       RETURNING id`,
      [params.tenantId, params.accountId, params.conversationId, subjectNormalized, messageDate],
    );
    if (rows[0]) return rows[0].id;
  }

  // Stufe 2: References/In-Reply-To gegen bereits bekannte Nachrichten
  const referenceIds = [...normalized.references, normalized.inReplyTo].filter(
    (ref): ref is string => Boolean(ref),
  );
  if (referenceIds.length > 0) {
    const { rows } = await client.query<{ thread_id: string }>(
      `SELECT thread_id FROM mail.email_messages
        WHERE account_id = $1 AND internet_message_id = ANY($2::text[]) AND thread_id IS NOT NULL
        ORDER BY received_at DESC NULLS LAST LIMIT 1`,
      [params.accountId, referenceIds],
    );
    if (rows[0]) {
      await client.query(
        `UPDATE mail.email_threads SET last_message_at = GREATEST(COALESCE(last_message_at, $2), $2) WHERE id = $1`,
        [rows[0].thread_id, messageDate],
      );
      return rows[0].thread_id;
    }
  }

  // Stufe 3: gleiches normalisiertes Subject + gemeinsamer Teilnehmer binnen 30 Tagen
  if (subjectNormalized.length > 0) {
    const participants = [
      normalized.from?.address,
      ...normalized.to.map((r) => r.address),
      ...normalized.cc.map((r) => r.address),
    ].filter((a): a is string => Boolean(a));
    if (participants.length > 0) {
      const { rows } = await client.query<{ id: string }>(
        `SELECT t.id
           FROM mail.email_threads t
          WHERE t.account_id = $1
            AND t.subject_normalized = $2
            AND t.last_message_at > $3::timestamptz - interval '30 days'
            AND EXISTS (
              SELECT 1 FROM mail.email_messages m
              LEFT JOIN mail.email_recipients r ON r.message_id = m.id
              WHERE m.thread_id = t.id
                AND (lower(m.from_address) = ANY($4::text[]) OR lower(r.address) = ANY($4::text[]))
            )
          ORDER BY t.last_message_at DESC
          LIMIT 1`,
        [params.accountId, subjectNormalized, messageDate, participants.map((p) => p.toLowerCase())],
      );
      if (rows[0]) {
        await client.query(
          `UPDATE mail.email_threads SET last_message_at = GREATEST(COALESCE(last_message_at, $2), $2) WHERE id = $1`,
          [rows[0].id, messageDate],
        );
        return rows[0].id;
      }
    }
  }

  // Fallback: neuer Thread ohne Provider-ConversationId
  const { rows } = await client.query<{ id: string }>(
    `INSERT INTO mail.email_threads (tenant_id, account_id, subject_normalized, participants, first_message_at, last_message_at)
     VALUES ($1, $2, $3, $4, $5, $5)
     RETURNING id`,
    [
      params.tenantId,
      params.accountId,
      subjectNormalized,
      JSON.stringify([normalized.from?.address, ...normalized.to.map((r) => r.address)].filter(Boolean)),
      messageDate,
    ],
  );
  return rows[0].id;
}

export type IngestedAttachment = {
  id: string;
  sha256: string;
  content: Buffer;
  contentType: string;
  sizeBytes: number;
  /** Bereits vorhandener Blob mit gleichem Hash (Dedup): Pfad wiederverwenden. */
  existingStoragePath: string | null;
};

export type IngestResult = {
  messageId: string;
  isNew: boolean;
  attachments: IngestedAttachment[];
};

export type ExistingAttachmentRef = {
  sha256: string;
  contentId: string | null;
};

export function shouldSkipExistingAttachment(
  existing: ExistingAttachmentRef[],
  incoming: { sha256: string; contentId: string | null },
): boolean {
  return existing.some(
    (row) =>
      row.sha256 === incoming.sha256 ||
      (incoming.contentId != null && row.contentId != null && row.contentId === incoming.contentId),
  );
}

export async function ingestMessage(
  client: pg.PoolClient,
  params: IngestParams,
  normalized: NormalizedMessage,
  direction: "inbound" | "outbound",
): Promise<IngestResult> {
  const threadId = await resolveThreadId(client, params, normalized);

  const { rows } = await client.query<{ id: string; inserted: boolean }>(
    `INSERT INTO mail.email_messages (
       tenant_id, account_id, folder_id, thread_id, direction, provider_message_id,
       internet_message_id, in_reply_to, references_ids, subject, from_address, from_name,
       snippet, body_html, body_text, sent_at, received_at, is_read, is_flagged,
       has_attachments, size_bytes, raw_headers
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
     ON CONFLICT (account_id, provider_message_id) WHERE provider_message_id IS NOT NULL
     DO UPDATE SET
       is_read = COALESCE(EXCLUDED.is_read, mail.email_messages.is_read),
       is_flagged = COALESCE(EXCLUDED.is_flagged, mail.email_messages.is_flagged),
       folder_id = COALESCE(EXCLUDED.folder_id, mail.email_messages.folder_id)
     RETURNING id, (xmax = 0) AS inserted`,
    [
      params.tenantId,
      params.accountId,
      params.folderId,
      threadId,
      direction,
      params.providerMessageId,
      normalized.internetMessageId,
      normalized.inReplyTo,
      normalized.references,
      normalized.subject,
      normalized.from?.address ?? null,
      normalized.from?.name ?? null,
      normalized.snippet,
      normalized.bodyHtml,
      normalized.bodyText,
      direction === "outbound" ? (normalized.date ?? null) : null,
      direction === "inbound" ? (normalized.date ?? new Date()) : null,
      params.isRead ?? false,
      params.isFlagged ?? false,
      normalized.attachments.length > 0,
      normalized.sizeBytes,
      JSON.stringify(normalized.headers),
    ],
  );

  const messageId = rows[0].id;
  const isNew = rows[0].inserted;

  if (isNew) {
    // Empfaenger
    const recipients = [
      ...normalized.to.map((r, i) => ({ kind: "to", ...r, position: i })),
      ...normalized.cc.map((r, i) => ({ kind: "cc", ...r, position: i })),
      ...normalized.bcc.map((r, i) => ({ kind: "bcc", ...r, position: i })),
      ...normalized.replyTo.map((r, i) => ({ kind: "reply_to", ...r, position: i })),
    ];
    for (const recipient of recipients) {
      await client.query(
        `INSERT INTO mail.email_recipients (tenant_id, message_id, kind, address, name, position)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [params.tenantId, messageId, recipient.kind, recipient.address, recipient.name, recipient.position],
      );
    }
  }

  const { rows: existingAttachmentRows } = await client.query<{
    sha256: string;
    content_id: string | null;
  }>(
    `SELECT sha256, content_id FROM mail.email_attachments WHERE message_id = $1`,
    [messageId],
  );
  const existingAttachments: ExistingAttachmentRef[] = existingAttachmentRows.map((row) => ({
    sha256: row.sha256,
    contentId: row.content_id,
  }));

  // Attachments: Metadaten + sha256 sofort; Blob-Upload macht der Aufrufer
  // (Inline bis Limit, sonst attachment.download-Job). Dedup via sha256/content_id.
  const ingestedAttachments: IngestedAttachment[] = [];
  for (const attachment of normalized.attachments) {
    const sha256 = createHash("sha256").update(attachment.content).digest("hex");
    if (shouldSkipExistingAttachment(existingAttachments, { sha256, contentId: attachment.contentId })) {
      continue;
    }

    const { rows: existingRows } = await client.query<{ storage_path: string }>(
      `SELECT storage_path FROM mail.email_attachments
        WHERE tenant_id = $1 AND sha256 = $2 AND download_status = 'stored' AND storage_path IS NOT NULL
        LIMIT 1`,
      [params.tenantId, sha256],
    );
    const existingStoragePath = existingRows[0]?.storage_path ?? null;

    const { rows: attachmentRows } = await client.query<{ id: string }>(
      `INSERT INTO mail.email_attachments (tenant_id, message_id, filename, content_type, size_bytes, content_id, is_inline, sha256, download_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending')
       RETURNING id`,
      [
        params.tenantId,
        messageId,
        attachment.filename,
        attachment.contentType,
        attachment.sizeBytes,
        attachment.contentId,
        attachment.isInline,
        sha256,
      ],
    );
    existingAttachments.push({ sha256, contentId: attachment.contentId });
    ingestedAttachments.push({
      id: attachmentRows[0].id,
      sha256,
      content: attachment.content,
      contentType: attachment.contentType,
      sizeBytes: attachment.sizeBytes,
      existingStoragePath,
    });
  }

  if (ingestedAttachments.length > 0 || existingAttachments.length > 0) {
    await client.query(
      `UPDATE mail.email_messages SET has_attachments = EXISTS (
         SELECT 1 FROM mail.email_attachments WHERE message_id = $1
       ) WHERE id = $1`,
      [messageId],
    );
  }

  if (isNew) {
    // Thread-Rollup
    if (threadId) {
      await client.query(
        `UPDATE mail.email_threads t SET
           message_count = (SELECT count(*) FROM mail.email_messages m WHERE m.thread_id = t.id),
           unread_count = (SELECT count(*) FROM mail.email_messages m WHERE m.thread_id = t.id AND m.is_read = false),
           has_attachments = EXISTS (SELECT 1 FROM mail.email_messages m WHERE m.thread_id = t.id AND m.has_attachments)
         WHERE t.id = $1`,
        [threadId],
      );
    }

    // Event fuer Audit + Node-RED (Phase 7 verdrahtet automation.emit_event)
    await client.query(
      `INSERT INTO mail.email_events (tenant_id, account_id, message_id, thread_id, event_type, payload)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        params.tenantId,
        params.accountId,
        messageId,
        threadId,
        direction === "inbound" ? "email_received" : "email_sent_synced",
        JSON.stringify({
          from: normalized.from?.address ?? null,
          subject: normalized.subject,
          has_attachments: normalized.attachments.length > 0,
        }),
      ],
    );
  } else if (ingestedAttachments.length > 0 && threadId) {
    await client.query(
      `UPDATE mail.email_threads t SET
         has_attachments = EXISTS (SELECT 1 FROM mail.email_messages m WHERE m.thread_id = t.id AND m.has_attachments)
       WHERE t.id = $1`,
      [threadId],
    );
  }

  return { messageId, isNew, attachments: ingestedAttachments };
}

/** Lokale ungelesene Nachrichten zaehlen — nicht Graph unreadItemCount. */
export async function recomputeFolderUnreadCount(
  client: pg.PoolClient,
  folderId: string,
): Promise<void> {
  await client.query(
    `UPDATE mail.email_folders f
        SET unread_count = (
          SELECT count(*)::int FROM mail.email_messages m
           WHERE m.folder_id = f.id AND m.is_read = false
        )
      WHERE f.id = $1`,
    [folderId],
  );
}

export async function recomputeAccountFolderUnreadCounts(
  client: pg.PoolClient,
  accountId: string,
): Promise<void> {
  await client.query(
    `UPDATE mail.email_folders f
        SET unread_count = (
          SELECT count(*)::int FROM mail.email_messages m
           WHERE m.folder_id = f.id AND m.is_read = false
        )
      WHERE f.account_id = $1`,
    [accountId],
  );
}

/**
 * Laedt die Blobs einer frisch ingesteten Nachricht hoch und setzt die
 * Attachment-Rows auf 'stored'. Blobs ueber `inlineLimitBytes` bleiben
 * 'pending' (spaeterer attachment.download-Job); Dedup nutzt vorhandene Pfade.
 */
export async function storeIngestedAttachments(
  client: pg.PoolClient,
  params: { tenantId: string; messageId: string },
  attachments: IngestedAttachment[],
  uploader: {
    upload: (path: string, content: Buffer, contentType: string) => Promise<void>;
    pathFor: (tenantId: string, messageId: string, attachmentId: string) => string;
    bucket: string;
  } | null,
  inlineLimitBytes: number,
): Promise<void> {
  for (const attachment of attachments) {
    if (attachment.existingStoragePath) {
      await client.query(
        `UPDATE mail.email_attachments SET storage_bucket = $2, storage_path = $3, download_status = 'stored' WHERE id = $1`,
        [attachment.id, uploader?.bucket ?? "mail-attachments", attachment.existingStoragePath],
      );
      continue;
    }
    if (!uploader) continue; // Storage nicht konfiguriert -> bleibt pending
    if (attachment.sizeBytes > inlineLimitBytes) continue; // Oversize -> attachment.download-Job

    const path = uploader.pathFor(params.tenantId, params.messageId, attachment.id);
    try {
      await uploader.upload(path, attachment.content, attachment.contentType);
      await client.query(
        `UPDATE mail.email_attachments SET storage_bucket = $2, storage_path = $3, download_status = 'stored' WHERE id = $1`,
        [attachment.id, uploader.bucket, path],
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await client.query(
        `UPDATE mail.email_attachments SET download_status = 'failed' WHERE id = $1`,
        [attachment.id],
      );
      console.warn(`[ingest] attachment upload failed for ${attachment.id}: ${message}`);
    }
  }
}
