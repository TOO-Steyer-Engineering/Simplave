import { createClient } from "@/lib/database/server";
import { getMainAccessContext } from "@/lib/server/main-access";
import { hasAnyPermission, hasPermission } from "@/lib/permissions/requirePermission";
import { listFinanceSteeringWatchlists } from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";
import { FinanceShellChrome } from "@/components/finance/FinanceShellChrome";
import { FinanceSectionTree } from "./FinanceSectionTree";

export const dynamic = "force-dynamic";

/** Finance Layout — VTG-08-Baum; i18n kommt aus (main)/layout. */
export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: tm } = user
    ? await supabase.from("profiles").select("tenant_id").eq("id", user.id).single()
    : { data: null };
  const access = await getMainAccessContext(supabase);
  const financePlusEnabled = access.financePlusEnabled ?? false;

  const [watchlistsResult, canCreateTenant, canCreateTeam] = user
    ? await Promise.all([
        listFinanceSteeringWatchlists(),
        hasPermission(supabase, "finance.manage"),
        hasAnyPermission(supabase, ["finance.write", "finance.manage"]),
      ])
    : [{ watchlists: [], error: undefined }, false, false];

  return (
    <FinanceShellChrome
      watchlists={watchlistsResult.watchlists}
      watchlistsError={watchlistsResult.error ?? null}
      mutationCaps={{ canManage: canCreateTenant, canWriteOrManage: canCreateTeam }}
    >
      <FinanceSectionTree financePlusEnabled={financePlusEnabled}>{children}</FinanceSectionTree>
    </FinanceShellChrome>
  );
}
