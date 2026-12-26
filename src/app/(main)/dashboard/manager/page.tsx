import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { employeeDepartmentNameEmbed } from "@/lib/hr/employee-select-embeds";
import { ManagerOverviewClient, type ManagerOverviewData } from "./ManagerOverviewClient";

type TeamMember = {
  id: string;
  first_name: string;
  last_name: string;
  job_title: string | null;
  is_active: boolean;
  departments: { name: string } | null;
};

type ExpiringQualification = {
  id: string;
  expires_at: string;
  hr_core_employees: { id: string; first_name: string; last_name: string } | null;
  employees: { id: string; first_name: string; last_name: string } | null;
  qualification_catalog: { name: string } | null;
};

type OpenChecklistItem = {
  id: string;
  title: string;
  due_date: string | null;
  employee_checklists: {
    id: string;
    name: string;
    hr_core_employees: { id: string; first_name: string; last_name: string } | null;
    employees: { id: string; first_name: string; last_name: string } | null;
  } | null;
};

type PendingLeaveRequest = {
  id: string;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string | null;
  special_reason: string | null;
  hr_core_employees: { id: string; first_name: string; last_name: string } | null;
  employees: { id: string; first_name: string; last_name: string } | null;
  hr_core_leave_types: { name: string; category: string } | null;
  leave_types: { name: string; category: string } | null;
};

type PendingFlextimeRequest = {
  id: string;
  request_date: string;
  hours_requested: number;
  reason: string | null;
  hr_core_employees: { id: string; first_name: string; last_name: string } | null;
  employees: { id: string; first_name: string; last_name: string } | null;
};

function employeeLabel(
  rel:
    | { first_name: string; last_name: string }
    | { first_name: string; last_name: string }[]
    | null
    | undefined,
): string {
  if (!rel) return "—";
  const row = Array.isArray(rel) ? rel[0] : rel;
  if (!row) return "—";
  return `${row.first_name ?? ""} ${row.last_name ?? ""}`.trim() || "—";
}

function pickEmployee<T extends { id: string; first_name: string; last_name: string }>(
  primary: T | null | undefined,
  fallback: T | null | undefined,
): T | null {
  return primary ?? fallback ?? null;
}

function pickRel<T>(rel: T | T[] | null | undefined): T | null {
  if (!rel) return null;
  return Array.isArray(rel) ? (rel[0] ?? null) : rel;
}

function leaveCategoryLabel(
  category: string | null,
  typeName: string | null,
  t: (key: string) => string,
): string {
  if (category === "PAID") return t("leave.types.PAID");
  if (category === "SPECIAL") return t("leave.types.SPECIAL");
  if (category === "UNPAID") return t("leave.types.UNPAID");
  return typeName ?? "—";
}

function daysUntil(dateStr: string): number {
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

export default async function ManagerOverviewPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth/login");

  const { t } = await getServerTranslator();

  const { data: managerEmployee } = await supabase
    .from("hr_core_employees")
    .select("id, tenant_id, first_name, last_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!managerEmployee) {
    return (
      <div className="space-y-4">
        <ShellPageTitle title={t("dashboard.manager.dashboard.title")} />
        <div className="ui-section p-6 text-sm text-muted-foreground">{t("dashboard.manager.noProfileLinked")}</div>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const { data: teamMembers } = await supabase
    .from("hr_core_employees")
    .select(`id, first_name, last_name, job_title, status, is_active, ${employeeDepartmentNameEmbed}`)
    .eq("manager_employee_id", managerEmployee.id)
    .order("last_name");

  const team = (teamMembers ?? []) as unknown as TeamMember[];
  const teamIds = team.map((member) => member.id);

  let expiringQuals: ExpiringQualification[] = [];
  let openItems: OpenChecklistItem[] = [];
  let pendingLeave: PendingLeaveRequest[] = [];
  let pendingFlextime: PendingFlextimeRequest[] = [];

  if (teamIds.length > 0) {
    const [qualsRes, itemsRes, leaveRes, flextimeRes] = await Promise.all([
      supabase
        .from("hr_plus_employee_qualifications")
        .select("id, expires_at, hr_core_employees(id, first_name, last_name), qualification_catalog(name)")
        .in("employee_id", teamIds)
        .gte("expires_at", today)
        .lte("expires_at", in30Days)
        .order("expires_at")
        .limit(20),
      supabase
        .from("hr_plus_employee_checklist_items")
        .select("id, title, due_date, employee_checklists(id, name, hr_core_employees(id, first_name, last_name))")
        .eq("is_completed", false)
        .not("due_date", "is", null)
        .order("due_date")
        .limit(20),
      supabase
        .from("hr_core_leave_requests")
        .select(
          "id, start_date, end_date, days_count, reason, special_reason, hr_core_employees(id, first_name, last_name), hr_core_leave_types(name, category)",
        )
        .in("employee_id", teamIds)
        .eq("status", "PENDING")
        .order("start_date")
        .limit(20),
      supabase
        .from("hr_core_flextime_requests")
        .select("id, request_date, hours_requested, reason, hr_core_employees(id, first_name, last_name)")
        .in("employee_id", teamIds)
        .eq("status", "PENDING")
        .order("request_date")
        .limit(20),
    ]);

    expiringQuals = (qualsRes.data ?? []) as unknown as ExpiringQualification[];
    const rawItems = (itemsRes.data ?? []) as unknown as OpenChecklistItem[];
    openItems = rawItems.filter((item) => {
      const checklist = pickRel(item.employee_checklists);
      const emp = pickEmployee(checklist?.hr_core_employees, checklist?.employees);
      return emp?.id && teamIds.includes(emp.id);
    });
    pendingLeave = (leaveRes.data ?? []) as unknown as PendingLeaveRequest[];
    pendingFlextime = (flextimeRes.data ?? []) as unknown as PendingFlextimeRequest[];
  }

  const activeTeam = team.filter((member) => member.is_active);
  const overdueItems = openItems.filter((item) => item.due_date && item.due_date < today);

  const data: ManagerOverviewData = {
    activeTeamCount: activeTeam.length,
    openTasksCount: openItems.length,
    overdueTasksCount: overdueItems.length,
    expiringQualsCount: expiringQuals.length,
    leaveRequestsCount: pendingLeave.length,
    flextimeRequestsCount: pendingFlextime.length,
    team: team.slice(0, 10).map((member) => ({
      id: member.id,
      label: `${member.first_name} ${member.last_name}`.trim(),
      jobTitle: member.job_title,
      department: member.departments?.name ?? null,
      isActive: member.is_active,
    })),
    teamTotal: team.length,
    pendingLeave: pendingLeave.map((row) => {
      const leaveType = row.hr_core_leave_types ?? row.leave_types;
      const category = leaveType?.category ?? null;
      return {
        id: row.id,
        employeeLabel: employeeLabel(pickEmployee(row.hr_core_employees, row.employees)),
        leaveTypeLabel: leaveCategoryLabel(category, leaveType?.name ?? null, t),
        leaveCategory: category,
        periodLabel: `${row.start_date} – ${row.end_date}`,
        daysCount: row.days_count,
        reason: row.reason,
        specialReason: row.special_reason,
      };
    }),
    pendingFlextime: pendingFlextime.map((row) => ({
      id: row.id,
      employeeLabel: employeeLabel(pickEmployee(row.hr_core_employees, row.employees)),
      requestDate: row.request_date,
      hoursRequested: row.hours_requested,
      reason: row.reason,
    })),
    openTasks: openItems.slice(0, 8).map((item) => {
      const checklist = pickRel(item.employee_checklists);
      const emp = pickEmployee(checklist?.hr_core_employees, checklist?.employees);
      const due = item.due_date;
      const days = due ? daysUntil(due) : null;
      return {
        id: item.id,
        title: item.title,
        employeeLabel: employeeLabel(emp),
        checklistId: checklist?.id ?? null,
        checklistName: checklist?.name ?? null,
        dueDate: due,
        daysUntil: days,
        isOverdue: Boolean(due && due < today),
      };
    }),
    expiringQuals: expiringQuals.map((row) => {
      const emp = pickEmployee(row.hr_core_employees, row.employees);
      const days = daysUntil(row.expires_at);
      return {
        id: row.id,
        qualificationName: row.qualification_catalog?.name ?? "—",
        employeeId: emp?.id ?? null,
        employeeLabel: employeeLabel(emp),
        expiresAt: row.expires_at.slice(0, 10),
        daysUntil: days,
        isUrgent: days <= 7,
      };
    }),
  };

  return <ManagerOverviewClient data={data} />;
}
