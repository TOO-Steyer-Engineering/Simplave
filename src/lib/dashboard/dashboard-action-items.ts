import type { SupabaseClient } from "@supabase/supabase-js";
import { Routes } from "@/lib/routes";
import { hasAnyPermission } from "@/lib/permissions/permission-checks";
import { getFinanceOverviewAggregates } from "@/lib/finance/finance-overview-aggregates";
import { getDunningEligibleSummary } from "@/lib/finance/open-items-service";
import { loadProjectsHubDashboardKpis } from "@/lib/projects/projects-dashboard-hub-kpis";
import { getAccountsPayableAggregates } from "@/lib/finance/accounts-payable-service";
import { countDocumentAttachmentBlockers } from "@/lib/dashboard/document-attachment-blocker-count";
import { buildFinanceInvoicesPendingApprovalTenantHref } from "@/lib/finance/finance-invoices-list-project-filter";

export type DashboardActionItem = {
  id: string;
  labelKey: string;
  count: number;
  href: string;
};

const FINANCE_PERMS = ["finance.read", "finance.write", "finance.manage"];
const PROJECTS_PERMS = ["projects.read", "projects.write", "projects.manage"];
const HR_PERMS = ["hr.read", "hr.write", "hr.manage"];

async function safeCount(
  query: PromiseLike<{ count: number | null; error: unknown }>
): Promise<number> {
  try {
    const { count, error } = await query;
    return error ? 0 : count ?? 0;
  } catch {
    return 0;
  }
}

async function loadManagerPendingApprovals(
  supabase: SupabaseClient,
  userId: string
): Promise<number> {
  const { data: managerEmployee } = await supabase
    .from("hr_core_employees")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (!managerEmployee?.id) return 0;

  const { data: teamMembers } = await supabase
    .from("hr_core_employees")
    .select("id")
    .eq("manager_employee_id", managerEmployee.id);
  const teamIds = (teamMembers ?? []).map((m) => m.id).filter(Boolean);
  if (teamIds.length === 0) return 0;

  const [leaveRes, flextimeRes] = await Promise.all([
    safeCount(
      supabase
        .from("hr_core_leave_requests")
        .select("id", { count: "exact", head: true })
        .in("employee_id", teamIds)
        .eq("status", "PENDING")
    ),
    safeCount(
      supabase
        .from("hr_core_flextime_requests")
        .select("id", { count: "exact", head: true })
        .in("employee_id", teamIds)
        .eq("status", "PENDING")
    ),
  ]);

  return leaveRes + flextimeRes;
}

function pushIfPositive(
  items: DashboardActionItem[],
  item: Omit<DashboardActionItem, "count"> & { count: number }
): void {
  if (item.count > 0) items.push(item);
}

/**
 * Handlungsrelevante Punkte für den Dashboard-Action-Strip — nur Zähler > 0, permissionssicher.
 */
export async function loadDashboardActionItems(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<DashboardActionItem[]> {
  const [canFinance, canProjects, canHr] = await Promise.all([
    hasAnyPermission(supabase, FINANCE_PERMS).catch(() => false),
    hasAnyPermission(supabase, PROJECTS_PERMS).catch(() => false),
    hasAnyPermission(supabase, HR_PERMS).catch(() => false),
  ]);

  const items: DashboardActionItem[] = [];

  const loaders: Promise<void>[] = [];

  if (canFinance) {
    loaders.push(
      (async () => {
        const [aggregates, dunningEligible] = await Promise.all([
          getFinanceOverviewAggregates(supabase, tenantId).catch(() => null),
          getDunningEligibleSummary(supabase, tenantId).catch(() => ({ eligibleCount: 0 })),
        ]);
        if (aggregates) {
          pushIfPositive(items, {
            id: "finance.overdueInvoices",
            labelKey: "dashboard.overview.action.overdueInvoices",
            count: aggregates.invoices.overdueCount,
            href: `${Routes.finance.openItems}?overdue=1`,
          });
        }
        pushIfPositive(items, {
          id: "finance.dunningEligible",
          labelKey: "dashboard.overview.action.dunningEligible",
          count: dunningEligible.eligibleCount,
          href: Routes.finance.dunning,
        });
        const today = new Date().toISOString().slice(0, 10);
        const apAgg = await getAccountsPayableAggregates(supabase, tenantId, {
          evaluationDate: today,
        }).catch(() => null);
        if (apAgg) {
          pushIfPositive(items, {
            id: "finance.apOverdueLiabilities",
            labelKey: "dashboard.overview.action.apOverdueLiabilities",
            count: apAgg.overdueCount,
            href: `${Routes.finance.accountsPayable}?apDueSlice=overdue`,
          });
        }
        const attachmentBlockers = await countDocumentAttachmentBlockers(supabase, tenantId).catch(
          () => 0
        );
        pushIfPositive(items, {
          id: "finance.documentAttachmentBlockers",
          labelKey: "dashboard.overview.action.documentAttachmentBlockers",
          count: attachmentBlockers,
          href: Routes.finance.expenseReceipts,
        });
      })()
    );
  }

  if (canProjects) {
    loaders.push(
      (async () => {
        const kpis = await loadProjectsHubDashboardKpis(supabase, tenantId).catch(() => ({
          overdueOpenMilestones: 0,
          pendingInvoiceApprovals: 0,
        }));
        pushIfPositive(items, {
          id: "projects.overdueMilestones",
          labelKey: "dashboard.overview.action.overdueMilestones",
          count: kpis.overdueOpenMilestones,
          href: `${Routes.projects.reportsMilestones}?overdue=yes`,
        });
        pushIfPositive(items, {
          id: "projects.pendingApprovals",
          labelKey: "dashboard.overview.action.pendingApprovals",
          count: kpis.pendingInvoiceApprovals,
          href: buildFinanceInvoicesPendingApprovalTenantHref(),
        });
      })()
    );
  }

  if (canHr) {
    loaders.push(
      (async () => {
        const [expiringQualifications, pendingOnboardings] = await Promise.all([
          safeCount(
            supabase
              .from("hr_plus_employee_qualifications")
              .select("id", { count: "exact", head: true })
              .eq("status", "EXPIRING")
          ),
          safeCount(
            supabase
              .from("hr_plus_onboarding_checklists")
              .select("id", { count: "exact", head: true })
              .eq("status", "IN_PROGRESS")
          ),
        ]);
        pushIfPositive(items, {
          id: "hr.expiringQualifications",
          labelKey: "dashboard.overview.action.expiringQualifications",
          count: expiringQualifications,
          href: `${Routes.hr.qualifications}?status=EXPIRING`,
        });
        pushIfPositive(items, {
          id: "hr.pendingOnboardings",
          labelKey: "dashboard.overview.action.pendingOnboardings",
          count: pendingOnboardings,
          href: `${Routes.hr.onboarding}?status=IN_PROGRESS`,
        });
      })()
    );
  }

  loaders.push(
    (async () => {
      const pendingApprovals = await loadManagerPendingApprovals(supabase, userId);
      pushIfPositive(items, {
        id: "manager.pendingApprovals",
        labelKey: "dashboard.overview.action.managerApprovals",
        count: pendingApprovals,
          href: `${Routes.manager}#approvals`,
      });
    })()
  );

  await Promise.all(loaders);

  return items.sort((a, b) => b.count - a.count || a.labelKey.localeCompare(b.labelKey));
}
