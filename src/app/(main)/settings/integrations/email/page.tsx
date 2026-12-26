import { redirect } from "next/navigation";
import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { canConnectMailViaOAuth } from "@/lib/mail/api-helpers";
import { loadMailAccounts } from "@/lib/mail/queries";
import { resolveMailConnectOptions } from "@/lib/mail/connect-options.server";
import { Routes } from "@/lib/routes";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { MailSettingsClient } from "@/components/mail/MailSettingsClient";

export const dynamic = "force-dynamic";

export default async function IntegrationsEmailPage() {
  const { t } = await getServerTranslator();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(Routes.auth.login);

  const tenantId = await getSessionTenantId();
  const canConnect =
    Boolean(tenantId) && (await canConnectMailViaOAuth(supabase, user.id, tenantId!));

  if (!canConnect) {
    return (
      <TreePageMain>
        <TreePageHeader title={t("nav.integrationsEmail")} />
        <TreePageSection>
          <p className="text-sm text-muted-foreground">{t("mail.settings.oauthForbidden")}</p>
        </TreePageSection>
      </TreePageMain>
    );
  }

  const [accounts, connectOptions] = await Promise.all([
    loadMailAccounts(supabase, { purpose: "manage", userId: user.id }),
    resolveMailConnectOptions(supabase),
  ]);

  return (
    <TreePageMain>
      <TreePageHeader title={t("nav.integrationsEmail")} />
      <TreePageSection>
        <MailSettingsClient
          initialAccounts={accounts}
          connectOptions={connectOptions}
          returnTo={Routes.settings.integrations.email}
          embedded
          currentUserId={user.id}
        />
      </TreePageSection>
    </TreePageMain>
  );
}
