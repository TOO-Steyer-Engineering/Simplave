import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
export async function POST(
 request: NextRequest,
 { params }: { params: Promise<{ candidateId: string }> }
) {
 const { candidateId } = await params;
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 // Check auth
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) {
 return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
 }
 // Check roles
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", auth.user.id);
 const roleNames = ((roleRes ?? []) as { roles: { name: string }[] | null }[])
 .flatMap((r) => r.roles ?? [])
 .map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (!canAccess) {
 return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
 }
 try {
 const formData = await request.formData();
 const file = formData.get("file") as File | null;
 const fileType = formData.get("file_type") as string; // "resume" or "cover_letter"
 if (!file) {
 return NextResponse.json({ error: t("api.errors.noFileProvided") }, { status: 400 });
 }
 // Validate file type
 const allowedTypes = [
 "application/pdf",
 "application/msword",
 "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
 "image/jpeg",
 "image/png",
 ];
 if (!allowedTypes.includes(file.type)) {
 return NextResponse.json({ error: t("api.errors.invalidFileTypeDocuments") }, { status: 400 });
 }
 // Validate file size (10MB)
 if (file.size > 10 * 1024 * 1024) {
 return NextResponse.json({ error: t("api.errors.fileTooLarge10mb") }, { status: 400 });
 }
 // Generate file path
 const ext = file.name.split(".").pop() || "pdf";
 const timestamp = Date.now();
 const fileName = `${candidateId}/${fileType}_${timestamp}.${ext}`;
 // Upload to Supabase Storage
 const { data: uploadData, error: uploadError } = await supabase.storage
 .from("candidate-documents")
 .upload(fileName, file, {
 contentType: file.type,
 upsert: true,
 });
 if (uploadError) {
 console.error("Upload error:", uploadError);
 return NextResponse.json({ error: uploadError.message }, { status: 500 });
 }
 // Update candidate with file path
 const updateField = fileType === "resume" ? "resume_path" : "cover_letter_path";
 await supabase
 .from("hr_plus_candidates")
 .update({ [updateField]: uploadData.path })
 .eq("id", candidateId);
 // Create activity
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 await supabase.from("hr_plus_candidate_activities").insert({
 tenant_id: tenantData,
 candidate_id: candidateId,
 activity_type: "NOTE",
 title: fileType === "resume" ? "Lebenslauf hochgeladen" : "Anschreiben hochgeladen",
 description: file.name,
 });
 return NextResponse.json({
 success: true,
 path: uploadData.path,
 });
 } catch (err) {
 console.error("Upload error:", err);
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 return NextResponse.json({ error: t("api.errors.uploadFailed") }, { status: 500 });
 }
}
