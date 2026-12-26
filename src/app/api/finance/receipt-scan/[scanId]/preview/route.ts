import { NextRequest, NextResponse } from "next/server";

import { parseAttachmentStorageRef } from "@/lib/documents/attachment-storage";
import { createClient, createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";

/**
 * Liefert Belegscan-Bild oder PDF same-origin (keine 127.0.0.1-Signed-URLs im Browser).
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ scanId: string }> },
) {
  const { scanId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();
  if (!profile?.tenant_id) {
    return NextResponse.json({ error: "no_tenant" }, { status: 403 });
  }

  const { data: scan } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .select("id, file_id, mime_type, file_name, tenant_id")
    .eq("id", scanId)
    .eq("tenant_id", profile.tenant_id)
    .maybeSingle();
  if (!scan?.file_id) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  if (!scan.mime_type?.startsWith("image/") && scan.mime_type !== "application/pdf") {
    return NextResponse.json({ error: "unsupported_preview" }, { status: 415 });
  }

  const { data: fileRow } = await supabase
    .schema("core")
    .from("files")
    .select("storage_path")
    .eq("id", scan.file_id)
    .eq("tenant_id", profile.tenant_id)
    .maybeSingle();
  const ref = parseAttachmentStorageRef(fileRow?.storage_path);
  if (!ref) {
    return NextResponse.json({ error: "invalid_storage_ref" }, { status: 404 });
  }

  const service = await createServiceRoleClient();
  const { data: blob, error } = await service.storage
    .from(ref.bucketName)
    .download(ref.objectPath);
  if (error || !blob) {
    return NextResponse.json({ error: error?.message ?? "download_failed" }, { status: 502 });
  }

  const fileName = scan.file_name ?? "beleg.jpg";
  return new NextResponse(blob.stream(), {
    headers: {
      "content-type": scan.mime_type,
      "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "cache-control": "private, max-age=300",
    },
  });
}
