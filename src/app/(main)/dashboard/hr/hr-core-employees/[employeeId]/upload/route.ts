import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { hasHrCoreManageRole } from "@/lib/hr/hr-roles";
import { getCurrentUserRoles } from "@/lib/server/request-context";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
const ALLOWED_TYPES = [
 "application/pdf",
 "image/jpeg",
 "image/png",
 "application/msword",
 "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const MAX_SIZE = 10 * 1024 * 1024; // 10MB
export async function POST(
 req: NextRequest,
 context: { params: Promise<{ employeeId: string }> }
) {
 try {
 const { employeeId } = await context.params;
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 // Auth check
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
 // Parse form data
 const formData = await req.formData();
 const file = formData.get("file") as File | null;
 const documentId = formData.get("document_id") as string | null;
 if (!file) {
 return NextResponse.json({ error: t("api.errors.noFileProvided") }, { status: 400 });
 }
 // Validate file type
 if (!ALLOWED_TYPES.includes(file.type)) {
 return NextResponse.json(
 { error: t("api.errors.invalidFileTypeDocuments") },
 { status: 400 }
 );
 }
 // Validate file size
 if (file.size > MAX_SIZE) {
 return NextResponse.json(
 { error: t("api.errors.fileTooLarge10mb") },
 { status: 400 }
 );
 }
 // Get employee tenant_id
 const { data: employee, error: empErr } = await supabase
 .from("hr_core_employees")
 .select("tenant_id")
 .eq("id", employeeId)
 .maybeSingle();
 if (empErr || !employee) {
 return NextResponse.json({ error: t("api.errors.employeeNotFound") }, { status: 404 });
 }
 // Generate file path
 const ext = file.name.split(".").pop() || "bin";
 const timestamp = Date.now();
 const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 50);
 const filePath = `${employee.tenant_id}/${employeeId}/${timestamp}_${safeName}`;
 // Upload to storage
 const buffer = Buffer.from(await file.arrayBuffer());
 const { error: uploadErr } = await supabase.storage
 .from("employee-documents")
 .upload(filePath, buffer, {
 contentType: file.type,
 upsert: false,
 });
 if (uploadErr) {
 console.error("Upload error:", uploadErr);
 return NextResponse.json(
 { error: t("api.errors.uploadFailed") + ": " + uploadErr.message },
 { status: 500 }
 );
 }
 // If document_id is provided, update the existing document record
 if (documentId) {
 const { error: updateErr } = await supabase
 .from("hr_core_employee_documents")
 .update({ file_path: filePath })
 .eq("id", documentId);
 if (updateErr) {
 console.error("Update document error:", updateErr);
 return NextResponse.json(
 { error: t("api.errors.uploadFailed") + ": " + updateErr.message },
 { status: 500 }
 );
 }
 }
 return NextResponse.json({
 success: true,
 file_path: filePath,
 message: t("api.messages.uploadSuccess"),
 });
 } catch (err) {
 console.error("Upload route error:", err);
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 return NextResponse.json(
 { error: t("api.errors.internalServerError") },
 { status: 500 }
 );
 }
}
