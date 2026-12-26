import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
export async function POST(
 request: NextRequest,
 { params }: { params: Promise<{ employeeId: string }> }
) {
 const { employeeId } = await params;
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 // Auth check
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) {
 return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
 }
 // Role check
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
 const file = formData.get("photo") as File | null;
 if (!file) {
 return NextResponse.json({ error: t("api.errors.noFileProvided") }, { status: 400 });
 }
 // Validate image type
 const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
 if (!allowedTypes.includes(file.type)) {
 return NextResponse.json({ error: t("api.errors.invalidFileTypePhoto") }, { status: 400 });
 }
 // Validate size (2MB)
 if (file.size > 2 * 1024 * 1024) {
 return NextResponse.json({ error: t("api.errors.fileTooLarge2mb") }, { status: 400 });
 }
 // Generate file path
 const ext = file.name.split(".").pop() || "jpg";
 const fileName = `${employeeId}/photo.${ext}`;
 // Upload to Supabase Storage (upsert)
 const { data: uploadData, error: uploadError } = await supabase.storage
 .from("employee-photos")
 .upload(fileName, file, {
 contentType: file.type,
 upsert: true,
 });
 if (uploadError) {
 console.error("Upload error:", uploadError);
 return NextResponse.json({ error: uploadError.message }, { status: 500 });
 }
 // Get public URL
 const { data: urlData } = supabase.storage
 .from("employee-photos")
 .getPublicUrl(uploadData.path);
 // Update employee record
 const { error: updateError } = await supabase
 .from("hr_core_employees")
 .update({ photo_url: urlData.publicUrl })
 .eq("id", employeeId);
 if (updateError) {
 return NextResponse.json({ error: updateError.message }, { status: 500 });
 }
 return NextResponse.json({
 success: true,
 photo_url: urlData.publicUrl,
 });
 } catch (err) {
 console.error("Photo upload error:", err);
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 return NextResponse.json({ error: t("api.errors.uploadFailed") }, { status: 500 });
 }
}
