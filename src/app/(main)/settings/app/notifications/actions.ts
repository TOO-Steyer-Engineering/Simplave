"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import type {
  FinanceSteeringExternalEmailFrequency,
  FinanceSteeringExternalPushFrequency,
} from "@/lib/finance/finance-steering-a11a-channel-contract";
import { parseFinanceSteeringFromEmailAccountId } from "@/lib/finance/finance-steering-mail-from";
import { canSendAsMailRole } from "@/lib/mail/account-access";
import { loadAccountUseRole } from "@/lib/mail/account-access.server";

const FREQUENCIES = new Set<FinanceSteeringExternalEmailFrequency>([
  "off",
  "immediate",
  "digest_daily",
  "digest_weekly",
]);

const PUSH_FREQUENCIES = new Set<FinanceSteeringExternalPushFrequency>(["off", "immediate"]);

export async function saveFinanceSteeringA11aDeliveryPreferences(formData: FormData) {
  const supabase = await createClient();
  const { t } = await getServerTranslator();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t("finance.steeringA11a.settings.errorUnauthorized") };

  if (!(await hasAnyPermission(supabase, ["finance.read", "finance.write", "finance.manage"]))) {
    return { error: t("finance.steeringA11a.settings.errorForbidden") };
  }

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = (profile as { tenant_id?: string } | null)?.tenant_id;
  if (!tenantId) return { error: t("finance.steeringA11a.settings.errorNoTenant") };

  const emailEnabled = formData.get("email_enabled") != null;
  const freqRaw = String(formData.get("email_frequency") ?? "off");
  const email_frequency = FREQUENCIES.has(freqRaw as FinanceSteeringExternalEmailFrequency)
    ? (freqRaw as FinanceSteeringExternalEmailFrequency)
    : "off";

  const effectiveFreq: FinanceSteeringExternalEmailFrequency = emailEnabled ? email_frequency : "off";

  const pushEnabled = formData.get("push_enabled") != null;
  const pushFreqRaw = String(formData.get("push_frequency") ?? "off");
  const push_frequency = PUSH_FREQUENCIES.has(pushFreqRaw as FinanceSteeringExternalPushFrequency)
    ? (pushFreqRaw as FinanceSteeringExternalPushFrequency)
    : "off";
  const effectivePushFreq: FinanceSteeringExternalPushFrequency = pushEnabled ? push_frequency : "off";

  const from_email_account_id = parseFinanceSteeringFromEmailAccountId(
    formData.get("from_email_account_id"),
  );
  if (emailEnabled) {
    if (!from_email_account_id) {
      return { error: t("finance.steeringA11a.settings.errorNoFromAccount") };
    }
    const role = await loadAccountUseRole(supabase, from_email_account_id);
    if (!canSendAsMailRole(role)) {
      return { error: t("finance.steeringA11a.settings.errorForbiddenFromAccount") };
    }
  }

  const { error } = await supabase.from("finance_steering_external_delivery_preferences").upsert(
    {
      tenant_id: tenantId,
      user_id: user.id,
      email_enabled: emailEnabled,
      email_frequency: effectiveFreq,
      push_enabled: pushEnabled,
      push_frequency: effectivePushFreq,
      from_email_account_id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id,user_id" }
  );

  if (error) return { error: error.message };
  revalidatePath("/settings/app/notifications");
  return { ok: true as const };
}
