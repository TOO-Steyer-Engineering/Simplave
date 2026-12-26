import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { hasHrPlusStaffRole } from "@/lib/hr/hr-roles";
import { getCurrentUserRoles } from "@/lib/server/request-context";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";

export async function GET(request: NextRequest) {
  const locale = await getEffectiveLocale();
  const { t } = await getServerTranslatorForLocale(locale);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
  }

  const roleNames = await getCurrentUserRoles();
  if (!hasHrPlusStaffRole(roleNames)) {
    return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
  }

  const qualificationId = request.nextUrl.searchParams.get("id");
  if (!qualificationId) {
    return NextResponse.json({ error: t("api.errors.invalidParameters") }, { status: 400 });
  }

  const { data: record, error: recErr } = await supabase
    .from("hr_plus_employee_qualifications")
    .select("id, document_path")
    .eq("id", qualificationId)
    .maybeSingle();
  if (recErr || !record?.document_path) {
    return NextResponse.json({ error: t("api.errors.notFound") }, { status: 404 });
  }

  const { data: blob, error } = await supabase.storage
    .from("qualification-documents")
    .download(record.document_path);
  if (error || !blob) {
    return NextResponse.json({ error: t("api.errors.fileNotFound") }, { status: 502 });
  }

  const fileName = record.document_path.split("/").pop() || "dokument";
  return new NextResponse(blob.stream(), {
    headers: {
      "content-type": blob.type || "application/octet-stream",
      "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "cache-control": "private, max-age=600",
      "x-content-type-options": "nosniff",
    },
  });
}
