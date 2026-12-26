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
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Input } from "@/components/ui/input";
type RoleJoinRow = { roles: { name: string }[] | null };
type ChecklistItem = {
 id: string;
 title: string;
 description: string | null;
 category: string | null;
 assignee_role: string | null;
 due_date: string | null;
 is_completed: boolean;
 is_required: boolean;
 completed_by: string | null;
 completed_at: string | null;
 sort_order: number;
 notes: string | null;
};
type Checklist = {
 id: string;
 name: string;
 checklist_type: string;
 status: string;
 reference_date: string | null;
 created_at: string;
 hr_core_employees: { first_name: string; last_name: string } | null;
};
function getTypeLabel(t: (k: string) => string, type: string) {
  if (type === "ONBOARDING") return t("dashboard.personnel.hrPlus.onboarding.typeOnboarding");
  if (type === "OFFBOARDING") return t("dashboard.personnel.hrPlus.onboarding.typeOffboarding");
  return t("dashboard.personnel.hrPlus.onboarding.typeGeneral");
}
async function toggleItem(formData: FormData) {
 "use server";
 const itemId = formData.get("item_id") as string;
 const checklistId = formData.get("checklist_id") as string;
 const currentState = formData.get("current_state") === "true";
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 const updateData: Record<string, unknown> = {
 is_completed: !currentState,
 completed_at: !currentState ? new Date().toISOString() : null,
 completed_by: !currentState ? auth?.user?.id ?? null : null,
 };
 const { error } = await supabase.from("hr_plus_employee_checklist_items").update(updateData).eq("id", itemId);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-onboarding/${checklistId}?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath(`/dashboard/hr/hr-plus-onboarding/${checklistId}`);
 redirect(`/dashboard/hr/hr-plus-onboarding/${checklistId}`);
}
async function addNote(formData: FormData) {
 "use server";
 const itemId = formData.get("item_id") as string;
 const checklistId = formData.get("checklist_id") as string;
 const notes = (formData.get("notes") as string)?.trim() || null;
 const supabase = await createClient();
 const { error } = await supabase.from("hr_plus_employee_checklist_items").update({ notes }).eq("id", itemId);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-onboarding/${checklistId}?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath(`/dashboard/hr/hr-plus-onboarding/${checklistId}`);
 redirect(`/dashboard/hr/hr-plus-onboarding/${checklistId}?ok=note_saved`);
}
async function completeChecklist(formData: FormData) {
 "use server";
 const checklistId = formData.get("checklist_id") as string;
 const supabase = await createClient();
 const { error } = await supabase.from("hr_plus_employee_checklists").update({
 status: "COMPLETED",
 completed_at: new Date().toISOString(),
 }).eq("id", checklistId);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-onboarding/${checklistId}?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath(`/dashboard/hr/hr-plus-onboarding/${checklistId}`);
 redirect(`/dashboard/hr/hr-plus-onboarding/${checklistId}?ok=completed`);
}
export default async function ChecklistDetailPage({
 params,
 searchParams,
}: {
 params: Promise<{ checklistId: string }>;
 searchParams?: Record<string, string | string[] | undefined>;
}) {
 const { checklistId } = await params;
 const sp = (await Promise.resolve(searchParams)) ?? {};
 const ok = typeof sp.ok === "string" ? sp.ok : null;
 const spError = typeof sp.error === "string" ? sp.error : null;
 const { t } = await getServerTranslator();
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) redirect("/auth/login");
 // Role check
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", auth.user.id);
 const roleNames = ((roleRes ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, auth.user?.email ?? null)) redirect("/dashboard");
 const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", auth.user.id).maybeSingle();
 const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, (profile as { tenant_id?: string } | null)?.tenant_id));
 // HR+ check
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 // Fetch checklist + items
 const [checklistRes, itemsRes] = await Promise.all([
 supabase.from("hr_plus_employee_checklists").select("*, hr_core_employees(first_name, last_name)").eq("id", checklistId).single(),
 supabase.from("hr_plus_employee_checklist_items").select("*").eq("checklist_id", checklistId).order("sort_order").order("title"),
 ]);
 const checklist = checklistRes.data as Checklist | null;
 if (!checklist) {
 redirect("/dashboard/hr/hr-plus-onboarding?error=checklist_not_found");
 }
 const items = (itemsRes.data ?? []) as ChecklistItem[];
 const completedCount = items.filter(i => i.is_completed).length;
 const requiredCount = items.filter(i => i.is_required).length;
 const requiredCompleted = items.filter(i => i.is_required && i.is_completed).length;
 const progress = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;
 const allRequiredDone = requiredCompleted === requiredCount;
 const empName = checklist.hr_core_employees
 ? `${checklist.hr_core_employees.first_name} ${checklist.hr_core_employees.last_name}`
 : "Unbekannt";
 const OTHER_CAT = "__other__";
 const categories = [...new Set(items.map(i => i.category ?? OTHER_CAT))];
 return (
 <div className="space-y-6">
 {ok ? (
 <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
 ✓ {ok === "completed" ? t("dashboard.personnel.hrPlus.onboarding.successCompleted") : ok === "note_saved" ? t("dashboard.personnel.hrPlus.onboarding.successNoteSaved") : ok === "assigned" ? t("dashboard.personnel.hrPlus.onboarding.successAssignedShort") : t("dashboard.personnel.hrPlus.onboarding.successSuccess")}
 </div>
 ) : null}
 {spError ? (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 ✗ {decodeURIComponent(spError)}
 </div>
 ) : null}
 <div className="flex items-start justify-between gap-4">
 <div>
 <div className="flex items-center gap-2">
 <ShellPageTitle title={checklist.name} />
 <span className={`rounded px-2 py-0.5 text-xs ${checklist.checklist_type === "ONBOARDING" ? "ui-status ui-status--ok" : checklist.checklist_type === "OFFBOARDING" ? "ui-status ui-status--warn" : "bg-[var(--color-neutral-100)]"}`}>
 {getTypeLabel(t, checklist.checklist_type)}
 </span>
 </div>
 <p className="text-sm text-[var(--shell-text-secondary)] mt-1">{t("dashboard.personnel.hrPlus.onboarding.employeePrefix")}: <strong>{empName}</strong></p>
 {checklist.reference_date && <p className="text-xs text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.onboarding.table.dueDate")}: {checklist.reference_date}</p>}
 </div>
  </div>
 {/* Progress */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="flex items-center gap-4">
 <div className="flex-1">
 <div className="flex justify-between text-sm mb-1">
 <span>{t("dashboard.personnel.hrPlus.onboarding.table.progress")}</span>
 <span className="font-medium">{completedCount}/{items.length} ({progress}%)</span>
 </div>
 <div className="h-3 bg-[var(--shell-muted-bg)] rounded-full overflow-hidden">
 <div className="h-full bg-company-primary rounded-full transition-all" style={{ width: `${progress}%` }} />
 </div>
 </div>
 <div className="text-right">
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.onboarding.requiredTasks")}</div>
 <div className={`text-lg font-semibold ${allRequiredDone ? "text-[var(--status-ok-fg)]" : "text-[var(--status-warn-fg)]"}`}>
 {requiredCompleted}/{requiredCount}
 </div>
 </div>
 {checklist.status === "IN_PROGRESS" && allRequiredDone && (
 <form action={completeChecklist}>
 <input type="hidden" name="checklist_id" value={checklist.id} />
 <Button className={buttonClasses({ variant: "success", size: "sm" })} type="submit">
 {t("dashboard.personnel.hrPlus.onboarding.completeButton")}
 </Button>
 </form>
 )}
 {checklist.status === "COMPLETED" && (
 <span className="rounded bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] px-3 py-1 text-sm font-medium">{t("dashboard.personnel.hrPlus.onboarding.completed")}</span>
 )}
 </div>
 </div>
 {/* Items grouped by category */}
 {categories.map(cat => {
 const catItems = items.filter(i => (i.category ?? OTHER_CAT) === cat);
 return (
 <div key={cat} className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] overflow-hidden">
 <div className="bg-[var(--color-neutral-100)] px-4 py-2 border-b">
 <span className="text-sm font-medium">{cat === OTHER_CAT ? t("dashboard.personnel.hrPlus.onboarding.categoryOther") : cat}</span>
 <span className="ml-2 text-xs text-[var(--shell-text-muted)]">
 {catItems.filter(i => i.is_completed).length}/{catItems.length}
 </span>
 </div>
 <div className="divide-y">
 {catItems.map(item => (
 <div key={item.id} className={`px-4 py-3 flex items-start gap-3 ${item.is_completed ? "bg-[var(--status-ok-bg)]/50" : ""}`}>
 <form action={toggleItem} className="pt-0.5">
 <input type="hidden" name="item_id" value={item.id} />
 <input type="hidden" name="checklist_id" value={checklist.id} />
 <input type="hidden" name="current_state" value={String(item.is_completed)} />
 <button type="submit" className={`w-5 h-5 rounded border-2 flex items-center justify-center ${item.is_completed ? "bg-[var(--status-ok)] border-[var(--status-ok)] text-white" : "border-input hover:border-[var(--theme-brand-primary)]"}`}>
 {item.is_completed && (
 <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
 </svg>
 )}
 </button>
 </form>
 <div className="flex-1 min-w-0">
 <div className={`font-medium text-sm ${item.is_completed ? "line-through text-[var(--shell-text-muted)]" : ""}`}>
 {item.title}
 {item.is_required && !item.is_completed && (
 <span className="ui-status ui-status--bad ml-1">{t("dashboard.personnel.hrPlus.onboarding.tasks.headerRequired")}</span>
 )}
 </div>
 {item.description && <div className="text-xs text-[var(--shell-text-muted)] mt-0.5">{item.description}</div>}
 <div className="flex items-center gap-3 mt-1 text-xs text-[var(--shell-text-muted)]">
 {item.assignee_role && <span>{t("dashboard.personnel.hrPlus.onboarding.tasks.headerOwner")}: {item.assignee_role}</span>}
 {item.due_date && (
 <span className={new Date(item.due_date) < new Date() && !item.is_completed ? "text-[var(--status-bad)] font-medium" : ""}>
 {t("dashboard.personnel.hrPlus.onboarding.duePrefix")}: {item.due_date}
 </span>
 )}
 {item.completed_at && <span className="text-[var(--status-ok-fg)]">{t("dashboard.personnel.hrPlus.onboarding.completedAtPrefix")}: {fmt.date(item.completed_at)}</span>}
 </div>
 {item.notes && <div className="ui-status ui-status--warn mt-1">{item.notes}</div>}
 {/* Add note inline */}
 <details className="mt-1">
 <summary className="text-xs text-company-primary cursor-pointer hover:underline">{t("dashboard.personnel.hrPlus.onboarding.addNote")}</summary>
 <form action={addNote} className="flex gap-2 mt-1">
 <input type="hidden" name="item_id" value={item.id} />
 <input type="hidden" name="checklist_id" value={checklist.id} />
 <Input name="notes" defaultValue={item.notes ?? ""} placeholder={t("dashboard.personnel.hrPlus.onboarding.notePlaceholder")} className="flex-1 text-xs"  />
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">{t("common.save")}</Button>
 </form>
 </details>
 </div>
 </div>
 ))}
 </div>
 </div>
 );
 })}
 </div>
 );
}
