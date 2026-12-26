import { NextResponse, type NextRequest } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ folderId: string }> };

/** Setzt alle ungelesenen Nachrichten eines Ordners auf gelesen. */
export async function POST(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;

  const { folderId } = await params;
  if (!folderId) {
    return NextResponse.json({ error: "missing_folder" }, { status: 400 });
  }

  const { data, error } = await ctx.supabase
    .schema("mail")
    .from("email_messages")
    .update({ is_read: true })
    .eq("folder_id", folderId)
    .eq("tenant_id", ctx.tenantId)
    .eq("is_read", false)
    .select("id");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Ordner-Badge synchron halten. Nachrichten sind bereits gelesen — ein
  // Fehler hier darf die Antwort nicht kippen, nur best effort.
  const { error: folderError } = await ctx.supabase
    .schema("mail")
    .from("email_folders")
    .update({ unread_count: 0 })
    .eq("id", folderId)
    .eq("tenant_id", ctx.tenantId);
  if (folderError) {
    console.error("mark-all-read: unread_count reset failed", folderError.message);
  }

  return NextResponse.json({ ok: true, updated: data?.length ?? 0 });
}
