import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

const BUCKET = "project-photos";
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;

async function authorizeProjectPhoto(
  projectId: string,
): Promise<
  | { ok: true; supabase: Awaited<ReturnType<typeof createClient>>; tenantId: string }
  | { ok: false; response: NextResponse }
> {
  const locale = await getEffectiveLocale();
  const { t } = await getServerTranslatorForLocale(locale);
  const supabase = await createClient();

  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, response: NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 }) };
  }

  if (!(await hasAnyPermission(supabase, ["projects.write", "projects.manage"]))) {
    return { ok: false, response: NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 }) };
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) {
    return { ok: false, response: NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 }) };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id, tenant_id")
    .eq("id", projectId)
    .maybeSingle();

  if (!project || project.tenant_id !== tenantId) {
    return { ok: false, response: NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 }) };
  }

  return { ok: true, supabase, tenantId };
}

function storagePrefix(tenantId: string, projectId: string) {
  return `${tenantId}/${projectId}`;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params;
  const auth = await authorizeProjectPhoto(projectId);
  if (!auth.ok) return auth.response;

  const locale = await getEffectiveLocale();
  const { t } = await getServerTranslatorForLocale(locale);
  const { supabase, tenantId } = auth;

  try {
    const formData = await request.formData();
    const file = formData.get("photo") as File | null;
    if (!file) {
      return NextResponse.json({ error: t("api.errors.noFileProvided") }, { status: 400 });
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: t("api.errors.invalidFileTypePhoto") }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: t("api.errors.fileTooLarge2mb") }, { status: 400 });
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const fileName = `${storagePrefix(tenantId, projectId)}/photo.${ext}`;

    const { data: uploadData, error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(fileName, file, { contentType: file.type, upsert: true });

    if (uploadError) {
      console.error("Project photo upload error:", uploadError);
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(uploadData.path);

    const { error: updateError } = await supabase
      .from("projects")
      .update({ photo_url: urlData.publicUrl })
      .eq("id", projectId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, photo_url: urlData.publicUrl });
  } catch (err) {
    console.error("Project photo upload error:", err);
    return NextResponse.json({ error: t("api.errors.uploadFailed") }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params;
  const auth = await authorizeProjectPhoto(projectId);
  if (!auth.ok) return auth.response;

  const locale = await getEffectiveLocale();
  const { t } = await getServerTranslatorForLocale(locale);
  const { supabase, tenantId } = auth;

  try {
    const folder = storagePrefix(tenantId, projectId);
    const { data: listed } = await supabase.storage.from(BUCKET).list(folder);
    const paths = (listed ?? []).map((f) => `${folder}/${f.name}`);
    if (paths.length > 0) {
      const { error: removeError } = await supabase.storage.from(BUCKET).remove(paths);
      if (removeError) {
        console.error("Project photo delete error:", removeError);
        return NextResponse.json({ error: removeError.message }, { status: 500 });
      }
    }

    const { error: updateError } = await supabase
      .from("projects")
      .update({ photo_url: null })
      .eq("id", projectId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Project photo delete error:", err);
    return NextResponse.json({ error: t("projects.photo.removeFailed") }, { status: 500 });
  }
}
