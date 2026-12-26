"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
const ALLOWED_LOCALES = new Set([
 "de-DE",
 "de-AT",
 "de-CH",
 "ru-RU",
 "pl-PL",
 "en-GB",
 "en-US",
 "es-ES",
 "nl-NL",
 "fr-FR",
 "it-IT",
]);
export async function updateProfileLocale(formData: FormData) {
 const supabase = await createClient();
 const localeRaw = formData.get("locale");
 const locale = (typeof localeRaw === "string" ? localeRaw : "").trim();
 if (!ALLOWED_LOCALES.has(locale)) {
 throw new Error(`Invalid locale: ${locale}`);
 }
 const { data: userRes, error: userErr } = await supabase.auth.getUser();
 if (userErr) throw userErr;
 const uid = userRes?.user?.id;
 if (!uid) throw new Error("Not authenticated.");
 // Determine whether profiles key is id or user_id via helper RPC (if present)
 let keyCol: "id" | "user_id" = "id";
 const keyColRes = await supabase.rpc("profiles_key_column");
 if (!keyColRes.error && typeof keyColRes.data === "string") {
 keyCol = keyColRes.data === "user_id" ? "user_id" : "id";
 }
 const { data: updated, error } = await supabase
 .from("profiles")
 .update({ locale })
 .eq(keyCol, uid)
 .select("locale");
 if (error) throw error;
 if (!updated || updated.length !== 1) {
 throw new Error(`ERR_PROFILE_NOT_UPDATED (matched_rows=${updated?.length ?? 0}, keyCol=${keyCol})`);
 }
 revalidatePath("/settings/overview");
 revalidatePath("/settings/app/locale");
 revalidatePath("/dashboard/planning/calendar");
}
