import { NextRequest, NextResponse } from "next/server";

import { createServiceRoleClient } from "@/lib/database/server";
import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";

export const dynamic = "force-dynamic";

/**
 * Streamt einen Anhang aus dem Storage-Bucket. Der Berechtigungs-Check laeuft
 * ueber den tenant-scoped Client (RLS auf mail.email_attachments); erst danach
 * laedt service_role den Blob.
 *
 * `?inline=1` setzt Content-Disposition auf inline (fuer cid:-Bilder im HTML).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ attachmentId: string }> },
) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;
  const { attachmentId } = await params;
  const inline = request.nextUrl.searchParams.get("inline") === "1";

  const { data: attachment } = await ctx.supabase
    .schema("mail")
    .from("email_attachments")
    .select("id, filename, content_type, storage_bucket, storage_path, download_status")
    .eq("id", attachmentId)
    .maybeSingle();
  if (!attachment) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (attachment.download_status !== "stored" || !attachment.storage_path) {
    return NextResponse.json({ error: "attachment not stored yet" }, { status: 409 });
  }

  const service = await createServiceRoleClient();
  const { data: blob, error } = await service.storage
    .from(attachment.storage_bucket ?? "mail-attachments")
    .download(attachment.storage_path);
  if (error || !blob) {
    return NextResponse.json({ error: error?.message ?? "download failed" }, { status: 502 });
  }

  const disposition = inline ? "inline" : "attachment";
  return new NextResponse(blob.stream(), {
    headers: {
      "content-type": attachment.content_type || "application/octet-stream",
      "content-disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(attachment.filename)}`,
      "cache-control": "private, max-age=3600",
    },
  });
}
