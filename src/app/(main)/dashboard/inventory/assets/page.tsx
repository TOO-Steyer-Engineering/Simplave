import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { hasAnyPermission, requireInventoryRead } from "@/lib/permissions/requirePermission";
import { lagerAssetsLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { HrCoreAssetsClient } from "./HrCoreAssetsClient";
import { HrCoreAssetsTabs } from "./HrCoreAssetsTabs";
import { parseAssetsBrowseQuery } from "./_lib/assets-client-query";
import type {
  HrAssetAssignmentRow,
  HrAssetCategoryRow,
  HrAssetRow,
  HrEmployeeOption,
} from "@/lib/hr/assets-types";

export default async function AssetsPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
  /** Hub stellt Firmenausstattung-Select bereits im Shell-Subheader bereit. */
  embeddedInHub?: boolean;
}) {
  const params = await searchParams;
  if (!embeddedInHub) {
    redirect(lagerAssetsLegacySearchToHubHref(params));
  }
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth");

  await requireInventoryRead(supabase);

  const canWrite = await hasAnyPermission(supabase, ["inventory.write", "inventory.manage"]);

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const regionalSettings = await loadEffectiveRegionalSettings(
    supabase,
    (profile as { tenant_id?: string } | null)?.tenant_id,
  );
  const { t } = await getServerTranslator();

  const urlOk = typeof params.ok === "string" ? params.ok : "";
  const urlError = typeof params.error === "string" ? params.error : "";
  const activeTab = typeof params.tab === "string" ? params.tab : "assets";
  const browseQuery = parseAssetsBrowseQuery(params);

  const [categoriesRes, assetsRes, openAssignmentsRes, allAssignmentsRes, employeesRes, clothingSizesRes] =
    await Promise.all([
      supabase.from("hr_core_asset_categories").select("*").eq("is_active", true).order("code"),
      supabase
        .from("hr_core_assets")
        .select("*, hr_core_asset_categories(code, name), asset_categories:hr_core_asset_categories(code, name)")
        .order("asset_number"),
      supabase
        .from("hr_core_asset_assignments")
        .select("*, assets:hr_core_assets(asset_number, name, serial_number), hr_core_employees(first_name, last_name)")
        .is("returned_at", null)
        .order("assigned_at", { ascending: false }),
      supabase
        .from("hr_core_asset_assignments")
        .select("*, hr_core_employees(first_name, last_name)")
        .order("assigned_at", { ascending: false })
        .limit(200),
      supabase
        .from("hr_core_employees")
        .select("id, first_name, last_name")
        .eq("is_active", true)
        .order("last_name"),
      supabase.from("hr_core_employee_clothing_sizes").select("*"),
    ]);

  const categories = (categoriesRes.data ?? []) as HrAssetCategoryRow[];
  const assets = (assetsRes.data ?? []) as HrAssetRow[];
  const assignments = (openAssignmentsRes.data ?? []) as HrAssetAssignmentRow[];
  const allAssignments = (allAssignmentsRes.data ?? []) as HrAssetAssignmentRow[];
  const employees = (employeesRes.data ?? []) as HrEmployeeOption[];
  const clothingSizes = clothingSizesRes.data ?? [];

  const availableAssets = assets.filter((a) => a.status === "AVAILABLE").length;
  const assignedAssets = assets.filter((a) => a.status === "ASSIGNED").length;

  return (
    <TreePageMain className="flex min-h-0 flex-1 flex-col">
      <TreePageHeader title={t("dashboard.personnel.hrCore.assets.title")} />
      <TreePageSection
        variant="structured"
        className="flex min-h-0 flex-1 flex-col gap-4 border-transparent bg-transparent shadow-none"
      >

      {urlOk && (
        <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
          {t("dashboard.personnel.hrCore.assets.success")}
        </div>
      )}
      {urlError && (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
          {t("dashboard.personnel.hrCore.assets.error")}: {decodeURIComponent(urlError)}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="ui-section p-4">
          <div className="text-sm text-muted-foreground">{t("dashboard.personnel.hrCore.assets.stats.total")}</div>
          <div className="mt-1 text-2xl font-semibold">{assets.length}</div>
        </div>
        <div className="ui-section p-4">
          <div className="text-sm text-muted-foreground">{t("dashboard.personnel.hrCore.assets.stats.available")}</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--status-ok-fg)]">{availableAssets}</div>
        </div>
        <div className="ui-section p-4">
          <div className="text-sm text-muted-foreground">{t("dashboard.personnel.hrCore.assets.stats.issued")}</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--status-warn-fg)]">{assignedAssets}</div>
        </div>
        <div className="ui-section p-4">
          <div className="text-sm text-muted-foreground">{t("dashboard.personnel.hrCore.assets.sections.categories")}</div>
          <div className="mt-1 text-2xl font-semibold">{categories.length}</div>
        </div>
      </div>

      <HrCoreAssetsTabs
        activeTab={activeTab}
        assets={assets}
        categories={categories}
        assignments={assignments}
        employees={employees}
        clothingSizes={clothingSizes}
        canWrite={canWrite}
      />

      {activeTab === "assets" && (
        <HrCoreAssetsClient
          assets={assets}
          categories={categories}
          assignments={assignments}
          allAssignments={allAssignments}
          employees={employees}
          browseQuery={browseQuery}
          canWrite={canWrite}
          displayCurrencyCode={regionalSettings.defaultCurrencyCode}
        />
      )}
      </TreePageSection>
    </TreePageMain>
  );
}
