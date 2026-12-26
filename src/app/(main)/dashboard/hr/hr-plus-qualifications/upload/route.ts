import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { hasHrPlusStaffRole } from "@/lib/hr/hr-roles";
import { getCurrentUserRoles } from "@/lib/server/request-context";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
export async function POST(request: NextRequest) {
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 // Auth check
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) {
 return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
 }
 const roleNames = await getCurrentUserRoles();
 if (!hasHrPlusStaffRole(roleNames)) {
 return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
 }
 try {
 const formData = await request.formData();
 const file = formData.get("file") as File | null;
 const qualificationRecordId = formData.get("qualification_id") as string | null;
 if (!file || !qualificationRecordId) {
 return NextResponse.json({ error: t("api.errors.fileAndQualRequired") }, { status: 400 });
 }
 if (file.size > 10 * 1024 * 1024) {
 return NextResponse.json({ error: t("api.errors.fileTooLarge10mb") }, { status: 400 });
 }
 const { data: record, error: recErr } = await supabase
 .from("hr_plus_employee_qualifications")
 .select("id, tenant_id")
 .eq("id", qualificationRecordId)
 .maybeSingle();
 if (recErr || !record?.tenant_id) {
 return NextResponse.json({ error: t("api.errors.notFound") }, { status: 404 });
 }
 const ext = file.name.split(".").pop() || "pdf";
 const timestamp = Date.now();
 const fileName = `${record.tenant_id}/${qualificationRecordId}/${timestamp}.${ext}`;
 // Upload to Supabase Storage
 const { data: uploadData, error: uploadError } = await supabase.storage
 .from("qualification-documents")
 .upload(fileName, file, {
 contentType: file.type,
 upsert: false,
 });
 if (uploadError) {
 console.error("Upload error:", uploadError);
 return NextResponse.json({ error: uploadError.message }, { status: 500 });
 }
 // Update qualification record
 const { error: updateError } = await supabase
 .from("hr_plus_employee_qualifications")
 .update({ document_path: uploadData.path })
 .eq("id", qualificationRecordId);
 if (updateError) {
 return NextResponse.json({ error: updateError.message }, { status: 500 });
 }
 return NextResponse.json({
 success: true,
 path: uploadData.path,
 });
 } catch (err) {
 console.error("Qualification document upload error:", err);
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 return NextResponse.json({ error: t("api.errors.uploadFailed") }, { status: 500 });
 }
}
