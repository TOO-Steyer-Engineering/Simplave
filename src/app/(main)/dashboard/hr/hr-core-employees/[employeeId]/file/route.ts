import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { hasHrCoreManageRole } from "@/lib/hr/hr-roles";
import { getCurrentUserRoles } from "@/lib/server/request-context";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ employeeId: string }> },
) {
  const locale = await getEffectiveLocale();
  const { t } = await getServerTranslatorForLocale(locale);
  const { employeeId } = await context.params;
  const documentId = req.nextUrl.searchParams.get("documentId");
  if (!documentId) {
    return NextResponse.json({ error: t("api.errors.invalidParameters") }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
  }

  const roleNames = await getCurrentUserRoles();
  if (!hasHrCoreManageRole(roleNames)) {
    return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
  }

  const { data: doc, error } = await supabase
    .from("hr_core_employee_documents")
    .select("id, title, file_path, employee_id")
    .eq("id", documentId)
    .eq("employee_id", employeeId)
    .maybeSingle();
  if (error || !doc?.file_path) {
    return NextResponse.json({ error: t("api.errors.notFound") }, { status: 404 });
  }

  const { data: blob, error: downloadErr } = await supabase.storage
    .from("employee-documents")
    .download(doc.file_path);
  if (downloadErr || !blob) {
    return NextResponse.json({ error: t("api.errors.fileNotFound") }, { status: 502 });
  }

  const fileName = doc.file_path.split("/").pop() || `${doc.title || "dokument"}.bin`;
  return new NextResponse(blob.stream(), {
    headers: {
      "content-type": blob.type || "application/octet-stream",
      "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "cache-control": "private, max-age=600",
      "x-content-type-options": "nosniff",
    },
  });
}
