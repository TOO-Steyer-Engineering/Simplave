"use client";

import { useCallback, useEffect, useState } from "react";
import { HrCoreAssetsClient } from "@/app/(main)/dashboard/inventory/assets/HrCoreAssetsClient";
import { ASSETS_BROWSE_DEFAULT_QUERY } from "@/app/(main)/dashboard/inventory/assets/_lib/assets-client-query";
import { CardContentSkeleton } from "@/components/ui/loading-skeletons";
import { useT } from "@/i18n/useT";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import type {
  HrAssetAssignmentRow,
  HrAssetCategoryRow,
  HrAssetRow,
  HrEmployeeOption,
} from "@/lib/hr/assets-types";
import { FALLBACK_EFFECTIVE_REGIONAL } from "@/lib/regional";
import { Routes } from "@/lib/routes";

type Loaded = {
  employeeId: string;
  assets: HrAssetRow[];
  categories: HrAssetCategoryRow[];
  assignments: HrAssetAssignmentRow[];
  allAssignments: HrAssetAssignmentRow[];
};

export function SelfServiceAssetsClient({ embedded = false }: { embedded?: boolean }) {
  const t = useT();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState<Loaded | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const supabase = createSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError(t("common.notLoggedIn"));
      setLoading(false);
      return;
    }

    const { data: employee, error: empErr } = await supabase
      .from("hr_core_employees")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (empErr || !employee) {
      setError(t("selfService.noProfile"));
      setLoading(false);
      return;
    }

    const [categoriesRes, openAssignmentsRes, allAssignmentsRes] = await Promise.all([
      supabase.from("hr_core_asset_categories").select("*").eq("is_active", true).order("code"),
      supabase
        .from("hr_core_asset_assignments")
        .select("*, assets:hr_core_assets(asset_number, name, serial_number), hr_core_employees(first_name, last_name)")
        .eq("employee_id", employee.id)
        .is("returned_at", null)
        .order("assigned_at", { ascending: false }),
      supabase
        .from("hr_core_asset_assignments")
        .select("*, hr_core_employees(first_name, last_name)")
        .eq("employee_id", employee.id)
        .order("assigned_at", { ascending: false }),
    ]);

    const assignments = (openAssignmentsRes.data ?? []) as HrAssetAssignmentRow[];
    const allAssignments = (allAssignmentsRes.data ?? []) as HrAssetAssignmentRow[];
    const activeAssetIds = [
      ...new Set(assignments.map((assignment) => assignment.asset_id).filter(Boolean)),
    ];

    let assets: HrAssetRow[] = [];
    if (activeAssetIds.length > 0) {
      const assetsRes = await supabase
        .from("hr_core_assets")
        .select(
          "*, hr_core_asset_categories(code, name), asset_categories:hr_core_asset_categories(code, name)",
        )
        .in("id", activeAssetIds)
        .order("asset_number");
      assets = (assetsRes.data ?? []) as HrAssetRow[];
    }

    setData({
      employeeId: employee.id,
      assets,
      categories: (categoriesRes.data ?? []) as HrAssetCategoryRow[],
      assignments,
      allAssignments,
    });
    setLoading(false);
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <CardContentSkeleton />;
  }

  if (error || !data) {
    return (
      <div className="ui-section space-y-2 p-6 text-sm text-muted-foreground">
        <p>{error || t("selfService.noProfile")}</p>
        <p>{t("selfService.contactHR")}</p>
      </div>
    );
  }

  return (
    <div className={embedded ? "space-y-4" : "flex min-h-0 flex-1 flex-col gap-4"}>
      <HrCoreAssetsClient
        assets={data.assets}
        categories={data.categories}
        assignments={data.assignments}
        allAssignments={data.allAssignments}
        employees={[] as HrEmployeeOption[]}
        browseQuery={ASSETS_BROWSE_DEFAULT_QUERY}
        canWrite={false}
        displayCurrencyCode={FALLBACK_EFFECTIVE_REGIONAL.defaultCurrencyCode}
        lockedEmployeeId={data.employeeId}
        selfServiceMode
        embedded={embedded}
        browseBasePath={Routes.selfService.assets}
      />
      <div className="ui-surface-brand-tint border border-[var(--theme-card-accent-border)] rounded-lg px-4 py-3">
        <p className="text-sm text-company-primary">{t("selfService.assetHint")}</p>
      </div>
    </div>
  );
}

export default function SelfServiceAssetsPage() {
  return <SelfServiceAssetsClient />;
}
