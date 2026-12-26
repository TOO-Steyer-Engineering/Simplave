import Link from "next/link";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import { getServerTranslator } from "@/i18n/server";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { BarList } from "@/components/charts/BarList";
import { employeeDepartmentNameEmbed } from "@/lib/hr/employee-select-embeds";
type RoleJoinRow = { roles: { name: string }[] | null };
export default async function HrPlusReportingPage() {
 const supabase = await createClient();
 const {
 data: { user },
 error: userErr,
 } = await supabase.auth.getUser();
 if (userErr || !user) redirect("/auth");
 // HR+ check
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 // Role check
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) redirect("/dashboard");
 const { t } = await getServerTranslator();
 // Fetch data for all reporting widgets
 const [
 headcountByDeptRes,
 headcountByLocRes,
 payrollSummaryRes,
 employeesRes,
 qualMatrixRes,
 qualCatalogRes,
 candidatesRes,
 trainingsRes,
 ] = await Promise.all([
 supabase.from("hr_core_employees").select(`id, department_id, ${employeeDepartmentNameEmbed}, is_active`),
 supabase.from("hr_core_employees").select("id, location_id, locations(name), is_active"),
 supabase.from("hr_core_pay_periods").select("id, year, month, status").order("year", { ascending: false }).order("month", { ascending: false }).limit(12),
 supabase.from("hr_core_employees").select("id, first_name, last_name, is_active, created_at, employment_start_date").eq("is_active", true),
 supabase.from("hr_plus_employee_qualifications").select("employee_id, qualification_id, status, expires_at"),
 supabase.from("hr_plus_qualification_catalog").select("id, name").eq("is_active", true).order("name"),
 supabase.from("hr_plus_candidates").select("id, status, current_stage, created_at"),
 supabase.from("hr_plus_training_sessions").select("id, status, starts_at, participant_count:hr_plus_training_participants(count)"),
 ]);
 const allEmployees = headcountByDeptRes.data ?? [];
 const activeEmployees = allEmployees.filter((e) => e.is_active);
 const inactiveEmployees = allEmployees.filter((e) => !e.is_active);
 // Headcount by Department
 const deptMap = new Map<string, { name: string; active: number; inactive: number }>();
 allEmployees.forEach((e) => {
 const key = e.department_id || "unassigned";
 const name = (e as unknown as { departments: { name: string } | null }).departments?.name || "Nicht zugewiesen";
 if (!deptMap.has(key)) deptMap.set(key, { name, active: 0, inactive: 0 });
 const entry = deptMap.get(key)!;
 if (e.is_active) entry.active++;
 else entry.inactive++;
 });
 // Headcount by Location
 const locEmployees = headcountByLocRes.data ?? [];
 const locMap = new Map<string, { name: string; active: number; inactive: number }>();
 locEmployees.forEach((e) => {
 const key = e.location_id || "unassigned";
 const name = (e as unknown as { locations: { name: string } | null }).locations?.name || "Nicht zugewiesen";
 if (!locMap.has(key)) locMap.set(key, { name, active: 0, inactive: 0 });
 const entry = locMap.get(key)!;
 if (e.is_active) entry.active++;
 else entry.inactive++;
 });
 // Qualification coverage
 const qualData = qualMatrixRes.data ?? [];
 const qualCatalog = qualCatalogRes.data ?? [];
 const totalQualSlots = activeEmployees.length * qualCatalog.length;
 const filledSlots = qualData.filter((q) => q.status === "VALID" || q.status === "EXPIRING").length;
 const expiredSlots = qualData.filter((q) => q.status === "EXPIRED").length;
 const expiringSlots = qualData.filter((q) => q.status === "EXPIRING").length;
 const coveragePercent = totalQualSlots > 0 ? Math.round((filledSlots / totalQualSlots) * 100) : 0;
 // Recruiting pipeline
 const candidates = candidatesRes.data ?? [];
 const activeCandidates = candidates.filter((c) => c.status === "ACTIVE").length;
 const hiredCandidates = candidates.filter((c) => c.status === "HIRED").length;
 const rejectedCandidates = candidates.filter((c) => c.status === "REJECTED").length;
 // Payroll periods
 const payPeriods = payrollSummaryRes.data ?? [];
 const openPeriods = payPeriods.filter((p) => p.status === "OPEN").length;
 const exportedPeriods = payPeriods.filter((p) => p.status === "EXPORTED").length;
 // Fluctuation: new hires in last 12 months
 const oneYearAgo = new Date();
 oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
 const recentHires = (employeesRes.data ?? []).filter((e) => {
 const startDate = (e as Record<string, unknown>).employment_start_date as string | null;
 const created = (e as Record<string, unknown>).created_at as string;
 const date = startDate || created;
 return date && new Date(date) >= oneYearAgo;
 }).length;
 return (
 <div className="space-y-6">
 <ShellPageTitle title={t("reporting.title")} description={t("dashboard.personnel.hrPlus.reporting.title")} />
 <div className="flex gap-2">
 <Link href="/dashboard/hr/hr-core-reports" className={buttonClasses({ variant: "outline", size: "sm" })}>
 Core-Reports
 </Link>
  </div>
 
 {/* KPI Overview Cards */}
 <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
 <div className="ui-section p-4">
 <div className="text-2xl font-bold text-company-primary">{activeEmployees.length}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.reporting.cards.activeEmployees")}</div>
 <div className="text-xs text-[var(--shell-text-muted)]">{inactiveEmployees.length} inaktiv</div>
 </div>
 <div className="ui-section p-4">
 <div className="text-2xl font-bold text-[var(--status-ok-fg)]">{recentHires}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.reporting.cards.hires12m")}</div>
 </div>
 <div className="ui-section p-4">
 <div className="text-2xl font-bold text-[var(--theme-ink)]">{activeCandidates}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.reporting.cards.activeCandidates")}</div>
 <div className="text-xs text-[var(--shell-text-muted)]">{hiredCandidates} eingestellt, {rejectedCandidates} abgelehnt</div>
 </div>
 <div className="ui-section p-4">
 <div className="text-2xl font-bold" style={{ color: coveragePercent >= 80 ? "#16a34a" : coveragePercent >= 50 ? "#ca8a04" : "#dc2626" }}>
 {coveragePercent}%
 </div>
 <div className="text-sm text-[var(--shell-text-secondary)] break-words">{t("dashboard.personnel.hrPlus.reporting.cards.qualificationCoverage")}</div>
 <div className="text-xs text-[var(--shell-text-muted)]">{expiringSlots} ablaufend, {expiredSlots} abgelaufen</div>
 </div>
 </div>
 {/* Headcount Charts */}
 <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
 {/* By Department */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("reporting.headcountByDept")}</h2>
 <BarList
 items={Array.from(deptMap.entries())
 .sort((a, b) => (b[1].active + b[1].inactive) - (a[1].active + a[1].inactive))
 .map(([, d]) => {
 const total = d.active + d.inactive;
 return { label: d.name, value: total, hint: `${d.active} / ${total}` };
 })}
 />
 </div>
 {/* By Location */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("reporting.headcountByLoc")}</h2>
 <BarList
 items={Array.from(locMap.entries())
 .sort((a, b) => (b[1].active + b[1].inactive) - (a[1].active + a[1].inactive))
 .map(([, l]) => {
 const total = l.active + l.inactive;
 return { label: l.name, value: total, hint: `${l.active} / ${total}` };
 })}
 />
 </div>
 </div>
 {/* Payroll Overview */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("reporting.payrollSummary")}</h2>
 <div className="flex gap-4 mb-3 text-sm">
 <div className="flex items-center gap-2">
 <span className="h-3 w-3 rounded-full bg-[var(--status-warn)] inline-block"></span>
 {t("reporting.payrollStatusOpen")} ({openPeriods})
 </div>
 <div className="flex items-center gap-2">
 <span className="h-3 w-3 rounded-full bg-[var(--theme-brand-primary)] inline-block"></span>
 {t("reporting.payrollStatusReview")}
 </div>
 <div className="flex items-center gap-2">
 <span className="h-3 w-3 rounded-full bg-[var(--status-ok)] inline-block"></span>
 {t("reporting.payrollStatusExported")} ({exportedPeriods})
 </div>
 </div>
 {payPeriods.length === 0 ? (
 <p className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.reporting.empty.noPeriods")}</p>
 ) : (
 <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2">
 {payPeriods.map((p) => {
 const color =
 p.status === "EXPORTED" ? "ui-status ui-status--ok" :
 p.status === "APPROVED" ? "bg-[var(--theme-badge-soft-bg)] text-company-primary border-[var(--theme-card-accent-border)]" :
 p.status === "REVIEW" ? "ui-surface-brand-tint text-company-primary border-[var(--theme-card-accent-border)]" :
 "ui-status ui-status--warn";
 return (
 <div key={p.id} className={`text-center rounded-[5px] border border-[var(--shell-border-subtle)] p-2 text-xs ${color}`}>
 <div className="font-medium">{String(p.month).padStart(2, "0")}/{p.year}</div>
 <div className="text-[10px] mt-0.5">{p.status === "OPEN" ? t("reporting.payrollStatusOpen") : p.status === "REVIEW" ? t("reporting.payrollStatusReview") : p.status === "APPROVED" ? t("reporting.payrollStatusApproved") : p.status === "EXPORTED" ? t("reporting.payrollStatusExported") : p.status}</div>
 </div>
 );
 })}
 </div>
 )}
 </div>
 {/* Quick Links */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-3">{t("dashboard.personnel.hrPlus.reporting.sections.detailReports")}</h2>
 <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
 <a href="/dashboard/hr/hr-core-reports#qual-matrix" className="text-sm ui-link">
 Qualifikations-Matrix
 </a>
 <Link href="/dashboard/hr/hr-core-reports/qual-matrix.csv" className="text-sm ui-link">
 Qual-Matrix CSV Export
 </Link>
 <Link href="/dashboard/hr/hr-core-employees/export.csv" className="text-sm ui-link">
 Mitarbeiter CSV Export
 </Link>
 <Link href="/dashboard/hr/hr-core-audit" className="text-sm ui-link">
 Audit-Log
 </Link>
 <Link href="/dashboard/hr/hr-core-audit/export.csv" className="text-sm ui-link">
 Audit CSV Export
 </Link>
 <Link href="/dashboard/hr/hr-plus-qualifications/import" className="text-sm text-[var(--theme-ink)] hover:underline">
 Qualifikationen importieren
 </Link>
 </div>
 </div>
 </div>
 );
}
