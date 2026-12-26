import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";

const ALLOWED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
];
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

    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
    }

    const { data: project } = await supabase
      .from("projects")
      .select("tenant_id")
      .eq("id", projectId)
      .maybeSingle();
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const title = (formData.get("title") as string) || "";
    const category = (formData.get("category") as string) || "general";

    if (!file) {
      return NextResponse.json({ error: t("api.errors.noFileProvided") }, { status: 400 });
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: t("api.errors.invalidFileTypeDocuments") }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: t("api.errors.fileTooLarge10mb") }, { status: 400 });
    }

    const ext = file.name.split(".").pop() || "bin";
    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 50);
    const filePath = `${project.tenant_id}/${projectId}/${timestamp}_${safeName}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadErr } = await supabase.storage
      .from("project-documents")
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      console.error("Project doc upload error:", uploadErr);
      return NextResponse.json(
        { error: t("api.errors.uploadFailed") + ": " + uploadErr.message },
        { status: 500 }
      );
    }

    const { data: doc, error: insertErr } = await supabase
      .from("project_documents")
      .insert({
        tenant_id: project.tenant_id,
        project_id: projectId,
        title: title || file.name,
        category,
        source: "upload",
        status: "active",
        file_path: filePath,
        storage_bucket: "project-documents",
        mime_type: file.type,
        file_size_bytes: file.size,
        version_number: 1,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (insertErr) {
      console.error("Project doc insert error:", insertErr);
      return NextResponse.json(
        { error: t("api.errors.uploadFailed") + ": " + insertErr.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      document_id: doc?.id,
      file_path: filePath,
      message: t("api.messages.uploadSuccess"),
    });
  } catch (err) {
    console.error("Project doc upload route error:", err);
    const locale = await getEffectiveLocale();
    const { t } = await getServerTranslatorForLocale(locale);
    return NextResponse.json(
      { error: t("api.errors.internalServerError") },
      { status: 500 }
    );
  }
}
