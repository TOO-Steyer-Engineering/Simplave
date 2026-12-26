import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { redirect } from "next/navigation";
import { Input } from "@/components/ui/input";
export const dynamic = "force-dynamic";
export default async function FinanceEmailLoggingSettingsPage() {
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) redirect("/auth/login");
 const { data: profile } = await supabase
 .from("profiles")
 .select("tenant_id")
 .eq("id", auth.user.id)
 .single();
 const tenant_id = profile?.tenant_id;
 if (!tenant_id) return null;
 const { t } = await getServerTranslator(tenant_id);
 const { data: settings } = await supabase
 .from("tenant_settings")
 .select("invoice_email_logging_bcc")
 .eq("tenant_id", tenant_id)
 .maybeSingle();
 async function save(formData: FormData) {
 "use server";
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) throw new Error("not_authenticated");
 const { data: profile } = await supabase
 .from("profiles")
 .select("tenant_id")
 .eq("id", auth.user.id)
 .single();
 const tenant_id = profile?.tenant_id;
 if (!tenant_id) throw new Error("tenant_not_set");
 const bcc = String(formData.get("bcc") ?? "").trim() || null;
 const { error } = await supabase
 .from("tenant_settings")
 .upsert(
 { tenant_id, invoice_email_logging_bcc: bcc, updated_at: new Date().toISOString() },
 { onConflict: "tenant_id" }
 );
 if (error) throw new Error(error.message);
 }
 return (
 <div className="p-6 space-y-4">
 <p className="text-sm text-muted-foreground">
 {t("settings.integrations.invoiceEmailLoggingDesc")}
 </p>
 <form action={save} className="space-y-2 max-w-xl">
 <label className="block text-sm font-medium" htmlFor="bcc">
 {t("settings.integrations.invoiceEmailLoggingBcc")}
 </label>
 <Input
 id="bcc"
 name="bcc"
 defaultValue={settings?.invoice_email_logging_bcc ?? ""} className="w-full"
 placeholder={t("settings.integrations.invoiceEmailLoggingPlaceholder")}
  />
 <button className="rounded-lg border px-3 py-2 text-sm" type="submit">
 {t("common.save")}
 </button>
 </form>
 </div>
 );
}
