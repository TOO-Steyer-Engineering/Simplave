import { redirect } from "next/navigation";
import { getServerTranslator } from "@/i18n/server";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { PasskeySettings } from "./PasskeySettings";
import { SecurityClient } from "./SecurityClient";
import { SessionPolicySettings } from "./SessionPolicySettings";
import { loadTenantSessionSettings } from "@/lib/auth/session-activity.server";
import {
  isMfaEnrollmentRequired,
  parseMyMfaStatus,
} from "@/lib/auth/mfa-status";
import { requireRequestAccessContext } from "@/lib/server/request-context";

export default async function SettingsSecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { t } = await getServerTranslator();
  const ctx = await requireRequestAccessContext("/auth/login");
  const {
    data: { user },
  } = await ctx.supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const tenantId = ctx.tenantId;
  const sessionSettings =
    tenantId != null ? await loadTenantSessionSettings(tenantId) : null;

  const { error } = await searchParams;
  const { data: mfaRaw } = await ctx.supabase.rpc("get_my_mfa_status");
  const showRequiredBanner =
    error === "mfa_required" || isMfaEnrollmentRequired(parseMyMfaStatus(mfaRaw));

  return (
    <TreePageMain>
      <TreePageHeader title={t("security.title")} />
      {showRequiredBanner ? (
        <div className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
          {t("security.banner.requiredNow")}
        </div>
      ) : null}
      <TreePageSection title={t("security.navLabel")}>
        <SecurityClient />
      </TreePageSection>
      <TreePageSection>
        <PasskeySettings />
      </TreePageSection>
      {sessionSettings && tenantId != null ? (
        <TreePageSection>
          <SessionPolicySettings tenantId={tenantId} {...sessionSettings} />
        </TreePageSection>
      ) : null}
    </TreePageMain>
  );
}
