import { redirect } from "next/navigation";

import { getServerTranslator } from "@/i18n/server";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { isOnboardingRequired, loadOnboardingState } from "@/lib/setup/onboarding.server";
import { hasPlusAdmin } from "@/lib/plus/adminGate";
import { DashboardGrid, type InitialWidget } from "@/components/dashboard/DashboardGrid";
import { loadDashboardActionItems } from "@/lib/dashboard/dashboard-action-items";
import { getAvailableMetrics } from "@/lib/dashboard/metric-catalog";
import { getAvailablePanels, toPanelMeta } from "@/lib/dashboard/panel-catalog";
import { buildPanelData } from "@/lib/dashboard/panel-types";
import { toMetricMeta, type MetricData, type MetricDefinition, type MetricKind } from "@/lib/dashboard/metric-types";
import { parseLayout, buildDefaultLayout, type WidgetConfig } from "@/lib/dashboard/dashboard-layout";
import { listTenantTaskAssigneeOptions, listTenantTasks } from "@/lib/tasks/tenant-tasks-service";
import { loadTasksAssignmentContext } from "@/lib/tasks/tenant-tasks-assignment-policy";
import { resolveEmployeeId } from "@/lib/hr/resolve-employee";

export const dynamic = "force-dynamic";

function emptyDataForKind(kind: MetricKind): MetricData {
  switch (kind) {
    case "scalar":
      return { kind: "scalar", value: 0 };
    case "breakdown":
      return { kind: "breakdown", segments: [] };
    case "timeseries":
      return { kind: "timeseries", points: [] };
    default:
      return { kind: "scalar", value: 0 };
  }
}

async function loadUserLayout(
  supabase: Awaited<ReturnType<typeof requireRequestAccessContext>>["supabase"],
  tenantId: string,
  userId: string,
  allowedMetrics: MetricDefinition[],
  allowedPanels: Awaited<ReturnType<typeof getAvailablePanels>>
): Promise<WidgetConfig[]> {
  let raw: unknown = null;
  try {
    const { data, error } = await supabase
      .from("dashboard_user_layouts")
      .select("layout")
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!error) raw = (data as { layout?: unknown } | null)?.layout ?? null;
  } catch {
    raw = null;
  }

  const parsed = parseLayout(raw, allowedMetrics, allowedPanels);
  if (parsed.length > 0) return parsed;
  return buildDefaultLayout(allowedMetrics, allowedPanels);
}

export default async function DashboardPage() {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, user } = ctx;
  const tenantId = ctx.tenantId ?? undefined;

  // First-Run-Onboarding: exakt nur bei jungfraeulichem Tenant + Admin
  if (tenantId && (await isOnboardingRequired(supabase, tenantId))) {
    redirect("/onboarding");
  }

  const [onboardingState, isAdmin] = tenantId
    ? await Promise.all([loadOnboardingState(supabase, tenantId), hasPlusAdmin().catch(() => false)])
    : [null, false];

  // Ersteinrichtung ausstehend: direkt zum Assistenten (kein Zwischen-Dashboard).
  if (isAdmin && onboardingState && !onboardingState.completed_at) {
    redirect("/onboarding");
  }

  const { t } = await getServerTranslator(tenantId);

  const [availableMetrics, availablePanels] = tenantId
    ? await Promise.all([
        getAvailableMetrics(supabase),
        getAvailablePanels({ supabase, tenantId, userId: user.id }),
      ])
    : [[], []];

  const availableMetas = availableMetrics.map(toMetricMeta);
  const availablePanelMetas = availablePanels.map(toPanelMeta);

  const [actionItems, openTasks, taskAssigneeOptions, assignmentCtx] = tenantId
    ? await Promise.all([
        loadDashboardActionItems(supabase, tenantId, user.id).catch(() => []),
        listTenantTasks(supabase, tenantId, {
          status: "open",
          involvingUserId: user.id,
          limit: 12,
        }).catch(() => []),
        listTenantTaskAssigneeOptions(supabase, tenantId).catch(() => []),
        loadTasksAssignmentContext(supabase, tenantId).catch(() => ({
          policy: "all_members" as const,
          canAssignToOthers: true,
        })),
      ])
    : [[], [], [], { policy: "all_members" as const, canAssignToOthers: true }];

  const employeeId = tenantId ? await resolveEmployeeId(supabase, user.id).catch(() => null) : null;

  const panelContext = {
    currentUserId: user.id,
    employeeId,
    assigneeOptions: taskAssigneeOptions,
    canAssignToOthers: assignmentCtx.canAssignToOthers,
    actionItems,
    tasks: openTasks,
  };

  let initialWidgets: InitialWidget[] = [];
  const hasWidgets = availableMetrics.length > 0 || availablePanels.length > 0;

  if (tenantId && hasWidgets) {
    const byMetricId = new Map(availableMetrics.map((m) => [m.id, m]));
    const layout = await loadUserLayout(supabase, tenantId, user.id, availableMetrics, availablePanels);

    initialWidgets = await Promise.all(
      layout.map(async (w): Promise<InitialWidget> => {
        if (w.kind === "panel" && w.panelId) {
          return {
            ...w,
            panelData: buildPanelData(w.panelId, panelContext) ?? undefined,
          };
        }

        const metric = w.metricId ? byMetricId.get(w.metricId) : undefined;
        if (!metric) return { ...w, kind: "metric", data: emptyDataForKind("scalar") };
        let data: MetricData;
        try {
          data = await metric.load({ supabase, tenantId, t });
        } catch {
          data = emptyDataForKind(metric.kind);
        }
        return { ...w, kind: "metric", data };
      })
    );
  }

  return (
    <div
      className={
        hasWidgets
          ? "dashboard-page-shell flex min-w-0 flex-1 flex-col max-lg:min-h-0 max-lg:overflow-hidden lg:min-h-full"
          : "flex min-w-0 flex-1 flex-col"
      }
    >
      {hasWidgets ? (
        <DashboardGrid
          title={t("nav.simplave.leitstand")}
          initialWidgets={initialWidgets}
          availableMetrics={availableMetas}
          availablePanels={availablePanelMetas}
          panelContext={panelContext}
        />
      ) : (
        <>
          <div className="ui-section p-5">
            <p className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.overview.empty")}</p>
          </div>
        </>
      )}
    </div>
  );
}
