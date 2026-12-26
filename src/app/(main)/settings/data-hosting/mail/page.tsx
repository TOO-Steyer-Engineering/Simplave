import { redirect } from "next/navigation";

import { TreePageHeader, TreePageMain, TreePageSection } from "@/components/layout/tree-page";
import { getServerTranslator } from "@/i18n/server";
import { getRuntimeDatabaseProvider, getRuntimeSystemMailConfig } from "@/lib/database/runtime.server";
import { Routes } from "@/lib/routes";
import { canSeeDataHostingNav, getMainAccessContext } from "@/lib/server/main-access";
import { requireRequestAccessContext } from "@/lib/server/request-context";

import { SystemMailForm } from "./SystemMailForm";

export const dynamic = "force-dynamic";

export default async function DataHostingMailPage() {
  const ctx = await requireRequestAccessContext(Routes.auth.login);
  const [access, provider] = await Promise.all([getMainAccessContext(ctx.supabase, ctx.roles), getRuntimeDatabaseProvider()]);
  if (!canSeeDataHostingNav(access, ctx.roles, provider)) {
    redirect(`${Routes.settings.app.locale}?error=data_hosting_forbidden`);
  }

  const { t } = await getServerTranslator();
  const stored = await getRuntimeSystemMailConfig();
  const envConfigured = Boolean(process.env.SIMPLAVE_SMTP_HOST?.trim());

  return (
    <TreePageMain>
      <TreePageHeader title={t("settings.systemMail.title")} description={t("settings.systemMail.description")} />
      <TreePageSection>
        <SystemMailForm
          envConfigured={envConfigured}
          initial={{
            host: stored?.host ?? "",
            port: stored?.port ?? 587,
            security: stored?.secure ? "tls" : "starttls",
            user: stored?.user ?? "",
            hasPassword: Boolean(stored?.password),
            fromAddress: stored?.fromAddress ?? "",
            fromName: stored?.fromName ?? "Simplave",
          }}
        />
      </TreePageSection>
    </TreePageMain>
  );
}
