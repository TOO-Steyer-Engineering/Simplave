import { getServerTranslator } from "@/i18n/server";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/database/server";
import { listMyTenants } from "@/lib/setup/tenant-membership.server";
import {
  parseJoinTenantQuery,
  shouldPromptSwitchToJoinTenant,
} from "@/lib/setup/tenant-join-request";
import {
  listInstallTenantsForJoin,
  listPendingTenantJoinRequests,
} from "@/lib/setup/tenant-join-request.server";
import {
  createAdditionalTenantAction,
  switchActiveTenantAction,
} from "./actions";
import { TenantJoinPanels } from "./TenantJoinPanels";

type SearchParams = Promise<{ ok?: string; error?: string; joinTenant?: string }>;

const ERROR_KEYS = [
  "tenant_company_name_required",
  "tenant_company_email_invalid",
  "tenant_id_missing",
  "already_member",
  "already_pending",
  "already_decided",
  "join_request_forbidden",
  "not_target_admin",
  "role_not_found",
  "request_not_found",
  "not_requester",
  "unknown_error",
] as const;

const JOIN_OK = ["requested", "cancelled", "accepted", "rejected"] as const;

function resolveError(
  raw: string | undefined,
  t: (key: string) => string,
): string | null {
  if (!raw) return null;
  if ((ERROR_KEYS as readonly string[]).includes(raw)) {
    const translated = t(`settings.tenants.errors.${raw}`);
    if (translated !== `settings.tenants.errors.${raw}`) return translated;
  }
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export default async function TenantsManagementPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const sp = (await searchParams) ?? {};
  const ok = typeof sp.ok === "string" ? sp.ok : null;
  const { t } = await getServerTranslator();
  const errorMsg = resolveError(typeof sp.error === "string" ? sp.error : undefined, t);

  const supabase = await createClient();
  const [memberships, installTenants, incoming, rolesResult] = await Promise.all([
    listMyTenants(supabase),
    listInstallTenantsForJoin(supabase),
    listPendingTenantJoinRequests(supabase),
    supabase.from("roles").select("id, name"),
  ]);

  const roles = (rolesResult.data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ""),
  }));

  const active = memberships.find((m) => m.isActive) ?? null;
  const activeId = active?.tenantId ?? null;
  const joinTenantId = parseJoinTenantQuery(sp.joinTenant);

  const otherCompanies = installTenants
    .filter((row) => !row.isMember)
    .map((row) => ({
      tenantId: row.tenantId,
      tenantName: row.tenantName,
      hasPendingRequest: row.hasPendingRequest,
      pendingRequestId: row.pendingRequestId,
    }));

  let switchHint: { tenantId: string; tenantName: string } | null = null;
  if (shouldPromptSwitchToJoinTenant(activeId, joinTenantId) && joinTenantId) {
    const installName = installTenants.find((row) => row.tenantId === joinTenantId)?.tenantName;
    const membershipName = memberships.find((m) => m.tenantId === joinTenantId)?.tenantName;
    switchHint = {
      tenantId: joinTenantId,
      tenantName: installName || membershipName || joinTenantId,
    };
  }

  const userIsAdmin = memberships.some((m) => m.isAdmin);
  const canCreate = userIsAdmin;

  return (
    <TreePageMain>
      <TreePageHeader title={t("settings.tenants.title")} />
      <TreePageSection variant="structured">
        {ok === "created" ? (
          <div className="rounded-[5px] border border-[var(--status-ok-border)]/40 bg-[var(--status-ok-bg)] p-3 text-sm text-[var(--status-ok-fg)]">
            {t("settings.tenants.success.created")}
          </div>
        ) : null}
        {ok === "switched" ? (
          <div className="rounded-[5px] border border-[var(--status-ok-border)]/40 bg-[var(--status-ok-bg)] p-3 text-sm text-[var(--status-ok-fg)]">
            {t("settings.tenants.success.switched")}
          </div>
        ) : null}
        {ok && (JOIN_OK as readonly string[]).includes(ok) ? (
          <div className="rounded-[5px] border border-[var(--status-ok-border)]/40 bg-[var(--status-ok-bg)] p-3 text-sm text-[var(--status-ok-fg)]">
            {t(`settings.tenants.success.${ok}`)}
          </div>
        ) : null}
        {errorMsg ? (
          <div className="rounded-[5px] border border-[var(--status-bad-border)]/40 bg-[var(--status-bad-bg)] p-3 text-sm text-[var(--status-bad-fg)]">
            <div className="font-semibold">{t("common.error")}</div>
            <div className="mt-1 break-words">{errorMsg}</div>
          </div>
        ) : null}

        <section className="space-y-3">
          <h2 className="text-base font-semibold">{t("settings.tenants.myCompanies")}</h2>
          {memberships.length === 0 ? (
            <p className="text-sm text-[var(--shell-text-muted)]">
              {t("settings.tenants.noMemberships")}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--shell-border-subtle)] overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
              {memberships.map((m) => (
                <li
                  key={m.tenantId}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-col">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{m.tenantName}</span>
                      {m.isActive ? (
                        <span className="rounded bg-[var(--status-ok)]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--status-ok-fg)]">
                          {t("settings.tenants.badges.active")}
                        </span>
                      ) : null}
                      {m.isDefault ? (
                        <span className="rounded bg-[var(--shell-muted-bg)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--shell-text-muted)]">
                          {t("settings.tenants.badges.default")}
                        </span>
                      ) : null}
                      {m.isAdmin ? (
                        <span className="rounded bg-[var(--theme-button-primary-bg)]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
                          {t("settings.tenants.badges.admin")}
                        </span>
                      ) : null}
                    </div>
                    <span className="text-xs text-[var(--shell-text-muted)]">
                      {t("settings.tenants.rolesLabel", {
                        roles:
                          m.roleNames.length > 0
                            ? m.roleNames.join(", ")
                            : t("settings.tenants.rolesEmpty"),
                      })}
                    </span>
                  </div>
                  {m.isActive ? (
                    <span className="text-xs text-[var(--shell-text-muted)]">
                      {t("settings.tenants.currentlyActive")}
                    </span>
                  ) : (
                    <form action={switchActiveTenantAction}>
                      <input type="hidden" name="tenantId" value={m.tenantId} />
                      <button
                        type="submit"
                        className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-3 py-1.5 text-xs font-medium text-[var(--shell-text-primary)] transition hover:bg-[var(--shell-nav-hover-bg)]"
                      >
                        {t("settings.tenants.setActive")}
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <TenantJoinPanels
          otherCompanies={otherCompanies}
          incoming={incoming}
          roles={roles}
          switchHint={switchHint}
          currentTenantName={active?.tenantName ?? ""}
        />

        <section className="space-y-3">
          <h2 className="text-base font-semibold">{t("settings.tenants.createSection")}</h2>
          {!userIsAdmin ? (
            <p className="text-sm text-[var(--shell-text-muted)]">
              {t("settings.tenants.adminOnly")}
            </p>
          ) : (
            <form
              action={createAdditionalTenantAction}
              className="grid gap-3 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 sm:grid-cols-2"
            >
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="companyName" className="text-sm font-medium">
                  {t("settings.tenants.form.companyName")}
                </label>
                <input
                  id="companyName"
                  name="companyName"
                  type="text"
                  required
                  minLength={2}
                  placeholder={t("settings.tenants.form.companyNamePlaceholder")}
                  className="w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-app-bg)] px-3 py-2 text-[var(--shell-text-primary)]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="companyEmail" className="text-sm font-medium">
                  {t("settings.tenants.form.companyEmail")}
                </label>
                <input
                  id="companyEmail"
                  name="companyEmail"
                  type="email"
                  placeholder={t("settings.tenants.form.companyEmailPlaceholder")}
                  className="w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-app-bg)] px-3 py-2 text-[var(--shell-text-primary)]"
                />
                <p className="text-xs text-[var(--shell-text-muted)]">
                  {t("settings.tenants.form.companyEmailHint")}
                </p>
              </div>
              <div className="flex items-end sm:justify-end">
                <Button type="submit" variant="default" size="sm" disabled={!canCreate}>
                  {t("settings.tenants.form.submit")}
                </Button>
              </div>
            </form>
          )}
        </section>
      </TreePageSection>
    </TreePageMain>
  );
}
