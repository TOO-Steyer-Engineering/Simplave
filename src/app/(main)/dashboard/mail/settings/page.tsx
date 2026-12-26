import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { canConnectMailViaOAuth } from "@/lib/mail/api-helpers";
import { loadMailAccounts } from "@/lib/mail/queries";
import { resolveMailConnectOptions } from "@/lib/mail/connect-options.server";
import { Routes } from "@/lib/routes";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import { MailSettingsClient } from "@/components/mail/MailSettingsClient";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { getServerTranslator } from "@/i18n/server";

export const dynamic = "force-dynamic";

export default async function MailSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(Routes.auth.login);

  const tenantId = await getSessionTenantId();
  if (!tenantId || !(await canConnectMailViaOAuth(supabase, user.id, tenantId))) {
    redirect("/dashboard");
  }

  const { t } = await getServerTranslator();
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
          returnTo={Routes.mail.settings}
          embedded
          currentUserId={user.id}
        />
      </TreePageSection>
    </TreePageMain>
  );
}
