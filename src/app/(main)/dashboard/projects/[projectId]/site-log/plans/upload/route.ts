import { after, NextRequest, NextResponse } from "next/server";
import { copyIntoProjectFolder } from "@/lib/files/project-files-folder.server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { inferPlanFileKind, PLAN_UPLOAD_MIME_TYPES } from "@/lib/projects/site-log-types";

const MAX_SIZE = 50 * 1024 * 1024;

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

    const { data: canManage } = await supabase.rpc("can_access_project_capability", {
      p_project_id: projectId,
      p_capability: "plan.manage",
    });
    if (!canManage) {
      return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
    }

    const { data: project } = await supabase
      .from("projects")
      .select("tenant_id, name")
      .eq("id", projectId)
      .maybeSingle();
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const name = (formData.get("name") as string) || "";
    const replacePlanId = (formData.get("replacePlanId") as string) || "";

    if (!file) {
      return NextResponse.json({ error: t("api.errors.noFileProvided") }, { status: 400 });
    }

    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const allowed =
      PLAN_UPLOAD_MIME_TYPES.includes(file.type as (typeof PLAN_UPLOAD_MIME_TYPES)[number]) ||
      ["dwg", "dxf", "dgn", "pdf", "png", "jpg", "jpeg", "webp"].includes(ext);
    if (!allowed) {
      return NextResponse.json({ error: t("api.errors.invalidFileTypeDocuments") }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: t("api.errors.fileTooLarge10mb") }, { status: 400 });
    }

    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 80);
    const filePath = `${project.tenant_id}/${projectId}/plans/${timestamp}_${safeName}`;
    const kind = inferPlanFileKind(file.name, file.type || "application/octet-stream");

    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadErr } = await supabase.storage
      .from("project-plans")
      .upload(filePath, buffer, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: t("api.errors.uploadFailed") + ": " + uploadErr.message },
        { status: 500 }
      );
    }

    // Jeder Planstand (auch DWG/DGN) liegt zusätzlich im Projektordner „Pläne“.
    if (typeof project.name === "string" && project.name) {
      const projectName = project.name;
      after(() =>
        copyIntoProjectFolder({
          projectName,
          folder: "Pläne",
          fileName: file.name,
          body: new Uint8Array(buffer),
          contentType: file.type || "application/octet-stream",
        }),
      );
    }

    if (replacePlanId) {
      const { data: existing } = await supabase
        .from("project_plans")
        .select("id, file_path")
        .eq("id", replacePlanId)
        .eq("project_id", projectId)
        .maybeSingle();
      if (!existing) {
        return NextResponse.json({ error: "Plan not found" }, { status: 404 });
      }

      const { data: plan, error: updateErr } = await supabase
        .from("project_plans")
        .update({
          name: name || file.name,
          file_path: filePath,
          mime_type: file.type,
          kind,
          page_count: kind === "pdf" ? 1 : 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", replacePlanId)
        .select("id, name, kind, mime_type")
        .single();

      if (updateErr) {
        return NextResponse.json(
          { error: t("api.errors.uploadFailed") + ": " + updateErr.message },
          { status: 500 }
        );
      }

      if (existing.file_path !== filePath) {
        await supabase.storage.from("project-plans").remove([existing.file_path]);
      }

      return NextResponse.json({ success: true, plan, replaced: true });
    }

    const { data: plan, error: insertErr } = await supabase
      .from("project_plans")
      .insert({
        tenant_id: project.tenant_id,
        project_id: projectId,
        name: name || file.name,
        file_path: filePath,
        storage_bucket: "project-plans",
        mime_type: file.type,
        kind,
        page_count: kind === "pdf" ? 1 : 1,
        created_by: user.id,
      })
      .select("id, name, kind, mime_type")
      .single();

    if (insertErr) {
      return NextResponse.json(
        { error: t("api.errors.uploadFailed") + ": " + insertErr.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, plan });
  } catch (err) {
    console.error("Plan upload error:", err);
    const locale = await getEffectiveLocale();
    const { t } = await getServerTranslatorForLocale(locale);
    return NextResponse.json({ error: t("api.errors.internalServerError") }, { status: 500 });
  }
}
