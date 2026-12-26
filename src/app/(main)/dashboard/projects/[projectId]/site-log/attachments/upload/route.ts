import { after, NextRequest, NextResponse } from "next/server";
import { copyIntoProjectFolder } from "@/lib/files/project-files-folder.server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { SITE_LOG_ATTACHMENT_MIME_TYPES } from "@/lib/projects/site-log-types";

const MAX_SIZE = 20 * 1024 * 1024;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await context.params;
    const locale = await getEffectiveLocale();
    const { t } = await getServerTranslatorForLocale(locale);
    const supabase = await createClient();

    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
    }

    const { data: canWrite } = await supabase.rpc("can_access_project_capability", {
      p_project_id: projectId,
      p_capability: "sitelog.write",
    });
    if (!canWrite) {
      return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const entryId = formData.get("entry_id") as string;

    if (!file || !entryId) {
      return NextResponse.json({ error: t("api.errors.noFileProvided") }, { status: 400 });
    }
    if (
      !SITE_LOG_ATTACHMENT_MIME_TYPES.includes(
        file.type as (typeof SITE_LOG_ATTACHMENT_MIME_TYPES)[number]
      )
    ) {
      return NextResponse.json({ error: t("api.errors.invalidFileTypeDocuments") }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: t("api.errors.fileTooLarge10mb") }, { status: 400 });
    }

    const { data: entry } = await supabase
      .from("project_site_log_entries")
      .select("tenant_id, project_id")
      .eq("id", entryId)
      .eq("project_id", projectId)
      .maybeSingle();
    if (!entry) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }

    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 80);
    const filePath = `${entry.tenant_id}/${projectId}/entries/${entryId}/${timestamp}_${safeName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadErr } = await supabase.storage
      .from("project-site-log")
      .upload(filePath, buffer, { contentType: file.type, upsert: false });

    if (uploadErr) {
      return NextResponse.json(
        { error: t("api.errors.uploadFailed") + ": " + uploadErr.message },
        { status: 500 }
      );
    }

    const { data: attachment, error: insertErr } = await supabase
      .from("project_site_log_entry_attachments")
      .insert({
        tenant_id: entry.tenant_id,
        entry_id: entryId,
        file_path: filePath,
        storage_bucket: "project-site-log",
        file_name: file.name,
        mime_type: file.type,
        file_size_bytes: file.size,
        created_by: user.id,
      })
      .select("id, file_name")
      .single();

    if (insertErr) {
      return NextResponse.json(
        { error: t("api.errors.uploadFailed") + ": " + insertErr.message },
        { status: 500 }
      );
    }

    // Baustellenfotos zusätzlich in den Projektordner „Fotos“ (nach der Antwort, best effort).
    if (file.type.startsWith("image/")) {
      const { data: project } = await supabase.from("projects").select("name").eq("id", projectId).maybeSingle();
      const projectName = typeof project?.name === "string" ? project.name : "";
      if (projectName) {
        const stamp = new Date().toISOString().slice(0, 16).replace("T", "_").replace(":", "");
        after(() =>
          copyIntoProjectFolder({
            projectName,
            folder: "Fotos",
            fileName: `${stamp}_${file.name}`,
            body: new Uint8Array(buffer),
            contentType: file.type,
          }),
        );
      }
    }

    return NextResponse.json({ success: true, attachment });
  } catch (err) {
    console.error("Site log attachment upload error:", err);
    const locale = await getEffectiveLocale();
    const { t } = await getServerTranslatorForLocale(locale);
    return NextResponse.json({ error: t("api.errors.internalServerError") }, { status: 500 });
  }
}
