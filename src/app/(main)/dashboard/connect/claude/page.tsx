import Link from "next/link";

import { Button } from "@/components/ui/button";
import { getServerTranslator } from "@/i18n/server";
import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { validateAuthorizeRequest } from "@/lib/mcp/oauth.server";
import { listMyTenants } from "@/lib/setup/tenant-membership.server";

import { decideClaudeConnection } from "./actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function toQuery(params: Record<string, string | string[] | undefined>): URLSearchParams {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === "string") q.set(k, v);
  }
  return q;
}

/** Bestätigungsseite der Claude-Anbindung (OAuth). Anmeldung und zweiter Faktor prüft der Proxy. */
export default async function ConnectClaudePage({ searchParams }: Props) {
  const { t } = await getServerTranslator();
  const query = toQuery(await searchParams);
  const check = await validateAuthorizeRequest(query);

  const frame = (children: React.ReactNode) => (
    <main className="mx-auto w-full max-w-lg px-4 py-10">
      <div className="rounded-[6px] border border-[var(--shell-border-subtle)] bg-[var(--shell-surface,white)] p-6">
        {children}
      </div>
    </main>
  );

  if (!check.ok) {
    return frame(
      <>
        <h1 className="m-0 text-lg font-semibold">{t("mcp.connect.title")}</h1>
        <p className="mt-3 text-sm text-[var(--shell-text-secondary)]">{t("mcp.connect.invalid")}</p>
      </>,
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: tenantId } = await supabase.rpc("current_tenant_id");
  const tenants = await listMyTenants(supabase);
  const company = tenants.find((m) => m.tenantId === tenantId) ?? null;
  const service = await createServiceRoleClient();
  const { data: settings } = await service
    .from("tenant_settings")
    .select("mcp_enabled")
    .eq("tenant_id", String(tenantId ?? ""))
    .maybeSingle();
  const enabled = (settings as { mcp_enabled?: boolean } | null)?.mcp_enabled === true;
  const clientName = check.client.client_name || "Claude";

  return frame(
    <>
      <h1 className="m-0 text-lg font-semibold">{t("mcp.connect.title")}</h1>
      <p className="mt-3 text-sm">{t("mcp.connect.intro", { client: clientName })}</p>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-[var(--shell-text-secondary)]">{t("mcp.connect.account")}</dt>
        <dd className="m-0">{user?.email ?? "—"}</dd>
        <dt className="text-[var(--shell-text-secondary)]">{t("mcp.connect.company")}</dt>
        <dd className="m-0">{company?.tenantName ?? "—"}</dd>
      </dl>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-[var(--shell-text-secondary)]">
        <li>{t("mcp.connect.pointRights")}</li>
        <li>{t("mcp.connect.pointDrafts")}</li>
        <li>{t("mcp.connect.pointRevoke")}</li>
      </ul>
      {enabled ? (
        <form action={decideClaudeConnection} className="mt-6 flex justify-end gap-2">
          <input type="hidden" name="query" value={query.toString()} />
          <Button type="submit" name="decision" value="deny" variant="outline">
            {t("mcp.connect.deny")}
          </Button>
          <Button type="submit" name="decision" value="allow">
            {t("mcp.connect.allow")}
          </Button>
        </form>
      ) : (
        <div className="mt-6 space-y-3">
          <p className="text-sm font-medium">{t("mcp.connect.disabled")}</p>
          {company?.isAdmin ? (
            <Link className="ui-link text-sm" href="/company/overview?tab=allgemein&section=claude">
              {t("mcp.connect.openSettings")}
            </Link>
          ) : (
            <p className="text-sm text-[var(--shell-text-secondary)]">{t("mcp.connect.askAdmin")}</p>
          )}
          <form action={decideClaudeConnection}>
            <input type="hidden" name="query" value={query.toString()} />
            <Button type="submit" name="decision" value="deny" variant="outline">
              {t("mcp.connect.deny")}
            </Button>
          </form>
        </div>
      )}
    </>,
  );
}
