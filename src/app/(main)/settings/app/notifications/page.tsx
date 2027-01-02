import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { PushNotificationToggle } from "@/components/settings/PushNotificationToggle";
import { TimeReminderSettings } from "@/components/settings/TimeReminderSettings";
import { loadTimeReminderSettings } from "./time-reminder-actions";
import { FinanceSteeringA11aDeliveryPreferencesForm } from "@/components/settings/FinanceSteeringA11aDeliveryPreferencesForm";
import {
  financeSteeringFetchExternalDeliveryPreferences,
  financeSteeringTenantExternalEmailAllowed,
  financeSteeringTenantExternalPushAllowed,
} from "@/lib/finance/finance-steering-a11a-preferences";
import { financeSteeringNotificationFromAccounts } from "@/lib/finance/finance-steering-mail-from";
import { loadMailAccounts } from "@/lib/mail/queries";

export default async function SettingsNotificationsPage() {
  const { t } = await getServerTranslator();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const canFinance = await hasAnyPermission(supabase, ["finance.read", "finance.write", "finance.manage"]);

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = (profile as { tenant_id?: string } | null)?.tenant_id;

  const timeReminder = await loadTimeReminderSettings();

  let prefs = null;
  let tenantEmailAllowed = true;
  let tenantPushAllowed = true;
  let fromAccounts: Array<{ id: string; label: string }> = [];
  if (tenantId && canFinance) {
    prefs = await financeSteeringFetchExternalDeliveryPreferences(supabase, tenantId, user.id);
    tenantEmailAllowed = await financeSteeringTenantExternalEmailAllowed(supabase, tenantId);
    tenantPushAllowed = await financeSteeringTenantExternalPushAllowed(supabase, tenantId);
    const mailboxes = financeSteeringNotificationFromAccounts(
      await loadMailAccounts(supabase, { purpose: "use", userId: user.id }),
    );
    fromAccounts = mailboxes.map((account) => {
      const name = account.display_name?.trim() ?? "";
      return {
        id: account.id,
        label: name ? `${name} (${account.email_address})` : account.email_address,
      };
    });
  }

  return (
    <TreePageMain>
      <TreePageHeader title={t("nav.notifications")} />
      <TreePageSection>
        <PushNotificationToggle />
      </TreePageSection>
      <TreePageSection>
        <TimeReminderSettings initial={timeReminder} />
      </TreePageSection>
      <TreePageSection>
        {canFinance && tenantId && prefs ? (
          <FinanceSteeringA11aDeliveryPreferencesForm
            tenantEmailGovernanceAllowed={tenantEmailAllowed}
            tenantPushGovernanceAllowed={tenantPushAllowed}
            initialEmailEnabled={prefs.email_enabled}
            initialFrequency={prefs.email_frequency}
            initialPushEnabled={prefs.push_enabled}
            initialPushFrequency={prefs.push_frequency}
            fromAccounts={fromAccounts}
            initialFromEmailAccountId={prefs.from_email_account_id}
          />
        ) : (
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("finance.steeringA11a.settings.financeOnlyHint")}</p>
        )}
      </TreePageSection>
    </TreePageMain>
  );
}
