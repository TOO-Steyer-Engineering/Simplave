import { redirect } from "next/navigation";

import { createClient } from "@/lib/database/server";
import { Routes } from "@/lib/routes";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import {
  canSeeDataHostingNav,
  getMainAccessContext,
} from "@/lib/server/main-access";
import { getRuntimeDatabaseProvider } from "@/lib/database/runtime.server";
import { isSystemMailConfigured } from "@/lib/mail/system-mail.server";
import {
  TreePageHeader,
  TreePageMain,
} from "@/components/layout/tree-page";
import { ButtonLink } from "@/components/ui/button";
import { getServerTranslator } from "@/i18n/server";
import { MonitoringSection } from "./MonitoringSection";
import { SystemStatusClient } from "./SystemStatusClient";

export const dynamic = "force-dynamic";

export default async function DataHostingStatusPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(Routes.auth.login);

  const ctx = await requireRequestAccessContext(Routes.auth.login);
  const [access, provider] = await Promise.all([
    getMainAccessContext(ctx.supabase, ctx.roles),
    getRuntimeDatabaseProvider(),
  ]);
  if (!canSeeDataHostingNav(access, ctx.roles, provider)) {
    redirect(`${Routes.settings.app.locale}?error=data_hosting_forbidden`);
  }

  const { t } = await getServerTranslator();
  const mailConfigured = await isSystemMailConfigured();

  return (
    <TreePageMain>
      <TreePageHeader
        title={t("settings.dataHostingStatus.page.title")}
        description={t("settings.dataHostingStatus.page.description")}
      />
      <SystemStatusClient />
      <MonitoringSection />
      <section className="ui-section space-y-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">{t("settings.systemMail.title")}</h2>
            <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
              {mailConfigured ? t("settings.systemMail.statusOn") : t("settings.systemMail.statusOff")}
            </p>
          </div>
          <ButtonLink href={Routes.settings.dataHosting.mail} variant="outline" size="sm">
            {t("settings.systemMail.open")}
          </ButtonLink>
        </div>
      </section>
    </TreePageMain>
  );
}
