import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createServiceRoleClient } from "@/lib/database/server";
import {
  ensureTenantSpace,
  requireFilesAccess,
  withUserToken,
  type FilesAccess,
} from "@/lib/files/access.server";
import { OcisRequestError } from "@/lib/files/ocis-graph";
import { createFolder, listFolder, putFile, type FilesEntry } from "@/lib/files/ocis-webdav";
import { FilesAccessError } from "@/lib/files/space-guard";
import { syncSpacePathAfterWrite } from "@/lib/search/index-project-file.server";

import { buildProjectMailCopyPath } from "./project-mail-copy-path";

const MAIL_ATTACHMENTS_BUCKET = "mail-attachments";

type AttachmentRow = {
  id: string;
  filename: string;
  content_type: string | null;
  size_bytes: number;
  sha256: string | null;
  storage_bucket: string | null;
  storage_path: string;
};

export type CopyMailAttachmentsResult = {
  copied: number;
  skipped: number;
  error?: string;
};

export type CopyMailAttachmentsParams = {
  supabase: SupabaseClient;
  tenantId: string;
  messageId: string;
  projectId: string;
};

async function ensureFolder(
  ctx: { base: string; token: string },
  driveId: string,
  path: string,
): Promise<void> {
  try {
    await createFolder(ctx.base, ctx.token, driveId, path);
  } catch (error) {
    if (error instanceof OcisRequestError && error.code === "conflict") return;
    throw error;
  }
}

/** Legt Ordnersegmente per MKCOL an (ohne FILES_ENTITY_KINDS). */
async function ensureFolderTree(
  access: FilesAccess,
  driveId: string,
  path: string,
): Promise<void> {
  const segments = path.split("/").filter((part) => part !== "");
  await withUserToken(access, async (ctx) => {
    let current = "";
    for (const segment of segments) {
      current = current === "" ? segment : `${current}/${segment}`;
      await ensureFolder(ctx, driveId, current);
    }
  });
}

function folderPathFor(filePath: string): string {
  const idx = filePath.lastIndexOf("/");
  return idx === -1 ? "" : filePath.slice(0, idx);
}

function isDuplicateInFolder(entry: FilesEntry, fileName: string, sizeBytes: number): boolean {
  return !entry.isFolder && entry.name === fileName && entry.sizeBytes === sizeBytes;
}

async function downloadAttachmentBlob(
  attachment: AttachmentRow,
): Promise<Uint8Array | null> {
  const service = await createServiceRoleClient();
  const { data: blob, error } = await service.storage
    .from(attachment.storage_bucket ?? MAIL_ATTACHMENTS_BUCKET)
    .download(attachment.storage_path);
  if (error || !blob) return null;
  const buffer = await blob.arrayBuffer();
  return new Uint8Array(buffer);
}

export async function copyMailAttachmentsToProject(
  params: CopyMailAttachmentsParams,
): Promise<CopyMailAttachmentsResult> {
  const { supabase, tenantId, messageId, projectId } = params;

  const { data: project } = await supabase
    .from("projects")
    .select("name")
    .eq("id", projectId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!project?.name) {
    return { copied: 0, skipped: 0, error: "project_not_found" };
  }

  const { data: message } = await supabase
    .schema("mail")
    .from("email_messages")
    .select("subject, received_at, sent_at")
    .eq("id", messageId)
    .maybeSingle();
  if (!message) {
    return { copied: 0, skipped: 0, error: "message_not_found" };
  }

  const receivedAtRaw = message.received_at ?? message.sent_at;
  if (!receivedAtRaw) {
    return { copied: 0, skipped: 0, error: "message_date_missing" };
  }
  const receivedAt = new Date(receivedAtRaw);
  const subject = message.subject ?? "";

  const { data: attachments } = await supabase
    .schema("mail")
    .from("email_attachments")
    .select(
      "id, filename, content_type, size_bytes, sha256, storage_bucket, storage_path, is_inline, download_status",
    )
    .eq("message_id", messageId)
    .eq("is_inline", false)
    .eq("download_status", "stored")
    .not("storage_path", "is", null);

  const stored = (attachments ?? []) as Array<
    AttachmentRow & { is_inline: boolean; download_status: string }
  >;
  if (stored.length === 0) {
    return { copied: 0, skipped: 0 };
  }

  let access: FilesAccess;
  try {
    access = await requireFilesAccess();
  } catch (error) {
    if (error instanceof FilesAccessError) {
      return { copied: 0, skipped: 0, error: error.code };
    }
    return { copied: 0, skipped: 0, error: "files_access_failed" };
  }

  if (!access.canWrite) {
    return { copied: 0, skipped: 0, error: "forbidden" };
  }

  const driveId = await ensureTenantSpace(access);
  const copiedHashes = new Set<string>();
  let copied = 0;
  let skipped = 0;

  for (const attachment of stored) {
    const sha = attachment.sha256?.trim() ?? "";
    if (sha !== "" && copiedHashes.has(sha)) {
      skipped += 1;
      continue;
    }

    const filePath = buildProjectMailCopyPath({
      projectName: project.name,
      receivedAt,
      subject,
      fileName: attachment.filename,
    });
    const folderPath = folderPathFor(filePath);
    const fileName = filePath.slice(folderPath.length + 1);

    await ensureFolderTree(access, driveId, folderPath);

    const existing = await withUserToken(access, (ctx) =>
      listFolder(ctx.base, ctx.token, driveId, folderPath),
    );
    if (existing.some((entry) => isDuplicateInFolder(entry, fileName, attachment.size_bytes))) {
      skipped += 1;
      if (sha !== "") copiedHashes.add(sha);
      continue;
    }

    const bytes = await downloadAttachmentBlob(attachment);
    if (!bytes) {
      return { copied, skipped, error: "attachment_download_failed" };
    }

    try {
      await withUserToken(access, (ctx) =>
        putFile(
          ctx.base,
          ctx.token,
          driveId,
          filePath,
          bytes,
          attachment.content_type ?? "application/octet-stream",
        ),
      );
    } catch {
      return { copied, skipped, error: "put_file_failed" };
    }

    await withUserToken(access, (ctx) =>
      syncSpacePathAfterWrite({
        supabase,
        tenantId,
        base: ctx.base,
        token: ctx.token,
        driveId,
        path: filePath,
        op: "upsert",
        projectId,
      }),
    ).catch(() => undefined);

    copied += 1;
    if (sha !== "") copiedHashes.add(sha);
  }

  return { copied, skipped };
}
