import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import { getServerTranslator } from "@/i18n/server";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
type RoleJoinRow = { roles: { name: string }[] | null };
type ChecklistTemplate = {
 id: string;
 name: string;
 description: string | null;
 checklist_type: string;
 is_default: boolean;
 is_active: boolean;
};
type EmployeeChecklist = {
 id: string;
 name: string;
 checklist_type: string;
 status: string;
 reference_date: string | null;
 created_at: string;
 employees: { first_name: string; last_name: string } | null;
 completed_count?: number;
 total_count?: number;
};
function getTypeLabel(t: (k: string) => string, type: string) {
  if (type === "ONBOARDING") return t("dashboard.personnel.hrPlus.onboarding.typeOnboarding");
  if (type === "OFFBOARDING") return t("dashboard.personnel.hrPlus.onboarding.typeOffboarding");
  return t("dashboard.personnel.hrPlus.onboarding.typeGeneral");
}
const STATUS_COLORS: Record<string, string> = {
 IN_PROGRESS: "bg-[var(--theme-badge-soft-bg)] text-company-primary",
 COMPLETED: "ui-status ui-status--ok",
 CANCELLED: "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]",
};
async function seedOffboardingTemplate() {
 "use server";
 const supabase = await createClient();
 const { error } = await supabase.rpc("seed_default_offboarding_template");
 if (error) {
 redirect(`/dashboard/hr/hr-plus-onboarding?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-onboarding");
 redirect("/dashboard/hr/hr-plus-onboarding?ok=offboarding_seeded");
}
async function deleteTemplate(formData: FormData) {
 "use server";
 const templateId = formData.get("template_id") as string;
 if (!templateId) redirect("/dashboard/hr/hr-plus-onboarding?error=missing_id");
 const supabase = await createClient();
 // Delete associated items first
 await supabase.from("hr_plus_checklist_template_items").delete().eq("template_id", templateId);
 const { error } = await supabase.from("hr_plus_checklist_templates").delete().eq("id", templateId);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-onboarding?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-onboarding");
 redirect("/dashboard/hr/hr-plus-onboarding?ok=deleted");
}
async function createTemplate(formData: FormData) {
 "use server";
 const name = (formData.get("name") as string)?.trim();
 const checklistType = formData.get("checklist_type") as string;
 const description = (formData.get("description") as string)?.trim() || null;
 const isDefault = formData.get("is_default") === "on";
 if (!name || !checklistType) {
 redirect("/dashboard/hr/hr-plus-onboarding?error=missing_fields");
 }
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const { error } = await supabase.from("hr_plus_checklist_templates").insert({
 tenant_id: tenantData,
 name,
 description,
 checklist_type: checklistType,
 is_default: isDefault,
 });
 if (error) {
 redirect(`/dashboard/hr/hr-plus-onboarding?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-onboarding");
 redirect("/dashboard/hr/hr-plus-onboarding?ok=template_created");
}
async function assignChecklist(formData: FormData) {
 "use server";
 const employeeId = formData.get("employee_id") as string;
 const templateId = formData.get("template_id") as string;
 const referenceDate = formData.get("reference_date") as string;
 if (!employeeId || !templateId) {
 redirect("/dashboard/hr/hr-plus-onboarding?error=missing_fields");
 }
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 // Get template
 const { data: template } = await supabase
 .from("hr_plus_checklist_templates")
 .select("*, checklist_template_items(*)")
 .eq("id", templateId)
 .single();
 if (!template) {
 redirect("/dashboard/hr/hr-plus-onboarding?error=template_not_found");
 }
 // Create checklist
 const { data: checklist, error: clError } = await supabase
 .from("hr_plus_employee_checklists")
 .insert({
 tenant_id: tenantData,
 employee_id: employeeId,
 template_id: templateId,
 name: template.name,
 checklist_type: template.checklist_type,
 reference_date: referenceDate || null,
 })
 .select("id")
 .single();
 if (clError) {
 redirect(`/dashboard/hr/hr-plus-onboarding?error=${encodeURIComponent(clError.message)}`);
 }
 // Create checklist items from template
 const items = (template.checklist_template_items ?? []) as Array<{
 id: string;
 title: string;
 description: string | null;
 category: string | null;
 default_assignee_role: string | null;
 due_days_offset: number | null;
 sort_order: number;
 is_required: boolean;
 }>;
 for (const item of items) {
 let dueDate: string | null = null;
 if (referenceDate && item.due_days_offset !== null) {
 const refDate = new Date(referenceDate);
 refDate.setDate(refDate.getDate() + item.due_days_offset);
 dueDate = refDate.toISOString().slice(0, 10);
 }
 await supabase.from("hr_plus_employee_checklist_items").insert({
 tenant_id: tenantData,
 checklist_id: checklist.id,
 template_item_id: item.id,
 title: item.title,
 description: item.description,
 category: item.category,
 assignee_role: item.default_assignee_role,
 due_date: dueDate,
 sort_order: item.sort_order,
 is_required: item.is_required,
 });
 }
 revalidatePath("/dashboard/hr/hr-plus-onboarding");
 redirect(`/dashboard/hr/hr-plus-onboarding/${checklist.id}?ok=assigned`);
}
export default async function OnboardingPage({
 searchParams,
}: {
 searchParams?: Record<string, string | string[] | undefined>;
}) {
 const sp = (await Promise.resolve(searchParams)) ?? {};
 const ok = typeof sp.ok === "string" ? sp.ok : null;
 const error = typeof sp.error === "string" ? sp.error : null;
 const { t } = await getServerTranslator();
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) redirect("/auth/login");
 // Check roles
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", auth.user.id);
 const roleNames = ((roleRes ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, auth.user?.email ?? null)) redirect("/dashboard");
 // HR+ License Check - Block access if not licensed
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 // Fetch data
 const [templatesRes, checklistsRes, empsRes] = await Promise.all([
 supabase.from("hr_plus_checklist_templates").select("*").eq("is_active", true).order("checklist_type").order("name"),
 supabase
 .from("hr_plus_employee_checklists")
 .select("*, hr_core_employees(first_name, last_name)")
 .order("created_at", { ascending: false })
 .limit(50),
 supabase.from("hr_core_employees").select("id, first_name, last_name").eq("is_active", true).order("last_name"),
 ]);
 const templates = (templatesRes.data ?? []) as unknown as ChecklistTemplate[];
 const checklists = (checklistsRes.data ?? []) as unknown as EmployeeChecklist[];
 const employees = (empsRes.data ?? []) as { id: string; first_name: string; last_name: string }[];
 // Get item counts for each checklist
 for (const cl of checklists) {
 const { count: total } = await supabase
 .from("hr_plus_employee_checklist_items")
 .select("id", { count: "exact", head: true })
 .eq("checklist_id", cl.id);
 const { count: completed } = await supabase
 .from("hr_plus_employee_checklist_items")
 .select("id", { count: "exact", head: true })
 .eq("checklist_id", cl.id)
 .eq("is_completed", true);
 cl.total_count = total ?? 0;
 cl.completed_count = completed ?? 0;
 }
 const activeChecklists = checklists.filter((c) => c.status === "IN_PROGRESS");
 return (
 <div className="space-y-6">
 {ok ? (
 <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
 ✓ {ok === "template_created" ? t("dashboard.personnel.hrPlus.onboarding.successTemplateCreated") : ok === "assigned" ? t("dashboard.personnel.hrPlus.onboarding.successAssigned") : ok === "offboarding_seeded" ? t("dashboard.personnel.hrPlus.onboarding.successOffboardingSeeded") : ok === "deleted" ? t("dashboard.personnel.hrPlus.onboarding.successDeleted") : t("dashboard.personnel.hrPlus.onboarding.successSuccess")}
 </div>
 ) : null}
 {error ? (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 ✗ {decodeURIComponent(error)}
 </div>
 ) : null}
 <div className="flex items-start justify-between gap-4">
 <div className="flex items-center gap-2">
 <ShellPageTitle title={t("onboarding.title")} />
 <span className="rounded bg-[var(--theme-badge-soft-bg)] px-2 py-0.5 text-company-primary text-xs font-medium">{t("dashboard.personnel.hrPlus.label")}</span>
 </div>
  </div>
 {/* Quick Stats */}
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-2xl font-semibold text-company-primary">{activeChecklists.filter((c) => c.checklist_type === "ONBOARDING").length}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.onboarding.activeOnboardings")}</div>
 </div>
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-2xl font-semibold text-[var(--status-warn-fg)]">{activeChecklists.filter((c) => c.checklist_type === "OFFBOARDING").length}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.onboarding.activeOffboardings")}</div>
 </div>
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-2xl font-semibold text-[var(--shell-text-secondary)]">{templates.length}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("onboarding.templates")}</div>
 </div>
 </div>
 {/* Assign Checklist */}
 {templates.length > 0 ? (
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-sm font-medium mb-3">{t("dashboard.personnel.hrPlus.onboarding.assignChecklist")}</div>
 <form action={assignChecklist} className="grid grid-cols-1 md:grid-cols-4 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.employeeRequired")}</div>
 <NativeSelect name="employee_id" required className="w-full">
 <option value="">{t("dashboard.personnel.hrPlus.onboarding.pleaseChoose")}</option>
 {employees.map((e) => (
 <option key={e.id} value={e.id}>{e.last_name}, {e.first_name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.templateRequired")}</div>
 <NativeSelect name="template_id" required className="w-full">
 <option value="">{t("dashboard.personnel.hrPlus.onboarding.pleaseChoose")}</option>
 {templates.map((tmpl) => (
 <option key={tmpl.id} value={tmpl.id}>[{getTypeLabel(t, tmpl.checklist_type)}] {tmpl.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.referenceDate")}</div>
 <DatePicker className="w-full" name="reference_date" />
 <div className="text-xs text-[var(--shell-text-muted)] mt-1">{t("dashboard.personnel.hrPlus.onboarding.referenceDateHint")}</div>
 </label>
 <div className="flex items-end">
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("dashboard.personnel.hrPlus.onboarding.assign")}
 </Button>
 </div>
 </form>
 </div>
 ) : null}
 {/* Active Checklists */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
 <div className="border-b px-4 py-3">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.onboarding.activeChecklistsCount", { count: activeChecklists.length })}</div>
 </div>
 <div className="overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.onboarding.table.employee")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.onboarding.table.checklist")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.onboarding.table.type")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.onboarding.table.progress")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.onboarding.table.dueDate")}</th>
 <th className="px-4 py-2 font-medium"></th>
 </tr>
 </thead>
 <tbody>
 {activeChecklists.length === 0 ? (
 <tr className="border-t">
 <td colSpan={6} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
 {t("dashboard.personnel.hrPlus.onboarding.noActiveChecklists")}
 </td>
 </tr>
 ) : (
 activeChecklists.map((cl) => {
 const empName = cl.employees ? `${cl.employees.last_name}, ${cl.employees.first_name}` : "—";
 const progress = cl.total_count ? Math.round((cl.completed_count ?? 0) / cl.total_count * 100) : 0;
 return (
 <tr key={cl.id} className="border-t hover:bg-[var(--shell-nav-hover-bg)]">
 <td className="px-4 py-2">{empName}</td>
 <td className="px-4 py-2 font-medium">{cl.name}</td>
 <td className="px-4 py-2">
 <span className={`rounded px-2 py-0.5 text-xs ${cl.checklist_type === "ONBOARDING" ? "ui-status ui-status--ok" : "ui-status ui-status--warn"}`}>
 {getTypeLabel(t, cl.checklist_type)}
 </span>
 </td>
 <td className="px-4 py-2">
 <div className="flex items-center gap-2">
 <div className="w-24 h-2 bg-[var(--shell-muted-bg)] rounded-full overflow-hidden">
 <div className="h-full bg-company-primary rounded-full" style={{ width: `${progress}%` }} />
 </div>
 <span className="text-xs text-[var(--shell-text-secondary)]">{cl.completed_count}/{cl.total_count}</span>
 </div>
 </td>
 <td className="px-4 py-2 text-[var(--shell-text-secondary)]">{cl.reference_date ?? "—"}</td>
 <td className="px-4 py-2">
 <Link href={`/dashboard/hr/hr-plus-onboarding/${cl.id}`} className="rounded-[5px] border border-[var(--shell-border-strong)] px-2 py-1 text-xs hover:bg-[var(--shell-muted-bg)]">
 {t("dashboard.personnel.hrPlus.onboarding.details")}
 </Link>
 </td>
 </tr>
 );
 })
 )}
 </tbody>
 </table>
 </div>
 </div>
 {/* Templates */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
 <div className="border-b px-4 py-3 flex items-center justify-between">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.onboarding.templates")} ({templates.length})</div>
 {templates.filter(t => t.checklist_type === "OFFBOARDING").length === 0 && (
 <form action={seedOffboardingTemplate}>
 <button type="submit" className="text-xs ui-link">
 {t("dashboard.personnel.hrPlus.onboarding.loadDefaultOffboarding")}
 </button>
 </form>
 )}
 </div>
 {templates.length === 0 ? (
 <div className="p-4 text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.onboarding.noTemplates")}</div>
 ) : (
 <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
 {templates.map((tmpl) => (
 <div key={tmpl.id} className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3">
 <div className="flex items-start justify-between gap-2">
 <div className="font-medium text-sm">{tmpl.name}</div>
 <span className={`rounded px-1.5 py-0.5 text-xs ${tmpl.checklist_type === "ONBOARDING" ? "ui-status ui-status--ok" : tmpl.checklist_type === "OFFBOARDING" ? "ui-status ui-status--warn" : "bg-[var(--color-neutral-100)]"}`}>
 {getTypeLabel(t, tmpl.checklist_type)}
 </span>
 </div>
 {tmpl.description ? <div className="text-xs text-[var(--shell-text-secondary)] mt-1">{tmpl.description}</div> : null}
 {tmpl.is_default ? <div className="text-xs text-company-primary mt-1">{t("dashboard.personnel.hrPlus.onboarding.defaultTemplate")}</div> : null}
 <div className="mt-2 flex gap-3">
 <Link href={`/dashboard/hr/hr-plus-onboarding/templates/${tmpl.id}`} className="text-xs ui-link">
 {t("dashboard.personnel.hrPlus.onboarding.editTemplate")}
 </Link>
 <form action={deleteTemplate} className="inline">
 <input type="hidden" name="template_id" value={tmpl.id} />
 <button
 type="submit"
 className="text-xs text-[var(--status-bad-fg)] hover:underline"
 >
 {t("common.delete")}
 </button>
 </form>
 </div>
 </div>
 ))}
 </div>
 )}
 {/* New Template Form */}
 <div className="border-t p-4">
 <div className="text-sm font-medium mb-3">{t("dashboard.personnel.hrPlus.onboarding.newTemplate")}</div>
 <form action={createTemplate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.nameRequired")}</div>
 <Input name="name" required className="w-full" placeholder={t("dashboard.personnel.hrPlus.onboarding.namePlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.typeRequired")}</div>
 <NativeSelect name="checklist_type" required className="w-full">
 <option value="ONBOARDING">{t("dashboard.personnel.hrPlus.onboarding.typeOnboarding")}</option>
 <option value="OFFBOARDING">{t("dashboard.personnel.hrPlus.onboarding.typeOffboarding")}</option>
 <option value="GENERAL">{t("dashboard.personnel.hrPlus.onboarding.typeGeneral")}</option>
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.description")}</div>
 <Input name="description" className="w-full"  />
 </label>
 <div className="flex items-end gap-3">
 <label className="text-sm flex items-center gap-2">
 <input type="checkbox" name="is_default"  className="size-4 rounded-[5px] border border-input" />
 <span>{t("dashboard.personnel.hrPlus.onboarding.default")}</span>
 </label>
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("common.create")}
 </Button>
 </div>
 </form>
 </div>
 </div>
 </div>
 );
}
