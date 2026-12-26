import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { finanzenLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { FinanceDatevExportClient, type DatevExportRunRow } from "./FinanceDatevExportClient";

export default async function FinanceDatevExportPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  embeddedInHub?: boolean;
}) {
  const params = searchParams ? await searchParams : {};
  if (!embeddedInHub) {
    redirect(finanzenLegacySearchToHubHref("datevExport", params));
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);

  const [{ data: targets }, { data: runs }] = await Promise.all([
    supabase
      .from("finance_datev_targets")
      .select("id, name, skr")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("finance_datev_export_runs")
      .select("id, status, date_from, date_to, lines_total, errors_count, created_at, finance_datev_targets(name, skr)")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  return (
    <FinanceDatevExportClient
      targets={targets ?? []}
      runs={(runs ?? []) as unknown as DatevExportRunRow[]}
      canWrite={canWrite}
    />
  );
}
