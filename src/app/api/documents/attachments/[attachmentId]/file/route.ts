import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { parseAttachmentStorageRef } from "@/lib/documents/attachment-storage";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

/**
 * Same-Origin-Stream für Office: Attachment-ID aus core.files, dann Storage
 * über den User-Client (RLS). Keine Signed URL in der Adresszeile.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ attachmentId: string }> },
) {
  const locale = await getEffectiveLocale();
  const { t } = await getServerTranslatorForLocale(locale);
  const { attachmentId } = await context.params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
  }

  const { data: file, error } = await supabase
    .schema("core")
    .from("files")
    .select("id, storage_path, file_name, mime_type")
    .eq("id", attachmentId)
    .maybeSingle();
  if (error || !file?.storage_path) {
    return NextResponse.json({ error: t("api.errors.notFound") }, { status: 404 });
  }

  const ref = parseAttachmentStorageRef(file.storage_path);
  if (!ref) {
    return NextResponse.json({ error: t("api.errors.notFound") }, { status: 404 });
  }

  const { data: blob, error: downloadErr } = await supabase.storage
    .from(ref.bucketName)
    .download(ref.objectPath);
  if (downloadErr || !blob) {
    return NextResponse.json({ error: t("api.errors.fileNotFound") }, { status: 502 });
  }

  const fileName = file.file_name || ref.objectPath.split("/").pop() || "dokument";
  return new NextResponse(blob.stream(), {
    headers: {
      "content-type": file.mime_type || blob.type || "application/octet-stream",
      "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "cache-control": "private, max-age=600",
      "x-content-type-options": "nosniff",
    },
  });
}
