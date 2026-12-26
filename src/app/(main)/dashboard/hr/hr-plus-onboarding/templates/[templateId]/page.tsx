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
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
type RoleJoinRow = { roles: { name: string }[] | null };
type TemplateItem = {
 id: string;
 title: string;
 description: string | null;
 category: string | null;
 default_assignee_role: string | null;
 due_days_offset: number | null;
 sort_order: number;
 is_required: boolean;
};
type Template = {
 id: string;
 name: string;
 description: string | null;
 checklist_type: string;
 is_default: boolean;
 is_active: boolean;
};
function getTypeLabel(t: (k: string) => string, type: string) {
  if (type === "ONBOARDING") return t("dashboard.personnel.hrPlus.onboarding.typeOnboarding");
  if (type === "OFFBOARDING") return t("dashboard.personnel.hrPlus.onboarding.typeOffboarding");
  return t("dashboard.personnel.hrPlus.onboarding.typeGeneral");
}
function getCategoryLabel(t: (k: string) => string, cat: string) {
  const map: Record<string, string> = {
    HR: "dashboard.personnel.hrPlus.onboarding.categoryHR",
    IT: "dashboard.personnel.hrPlus.onboarding.categoryIT",
    Equipment: "dashboard.personnel.hrPlus.onboarding.categoryEquipment",
    Abteilung: "dashboard.personnel.hrPlus.onboarding.categoryDepartment",
    Training: "dashboard.personnel.hrPlus.onboarding.categoryTraining",
    Sicherheit: "dashboard.personnel.hrPlus.onboarding.categorySafety",
    Sonstiges: "dashboard.personnel.hrPlus.onboarding.categoryOther",
  };
  return map[cat] ? t(map[cat]) : cat;
}
const CATEGORY_OPTIONS = ["HR", "IT", "Equipment", "Abteilung", "Training", "Sicherheit", "Sonstiges"];
const ROLE_OPTIONS = ["hr", "admin", "project_lead", "employee"];
async function addItem(formData: FormData) {
 "use server";
 const templateId = formData.get("template_id") as string;
 const title = (formData.get("title") as string)?.trim();
 const description = (formData.get("description") as string)?.trim() || null;
 const category = (formData.get("category") as string) || null;
 const defaultAssigneeRole = (formData.get("default_assignee_role") as string) || null;
 const dueDaysOffset = formData.get("due_days_offset") as string;
 const sortOrder = formData.get("sort_order") as string;
 const isRequired = formData.get("is_required") === "on";
 if (!title || !templateId) {
 redirect(`/dashboard/hr/hr-plus-onboarding/templates/${templateId}?error=missing_fields`);
 }
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const { error } = await supabase.from("hr_plus_checklist_template_items").insert({
 tenant_id: tenantData,
 template_id: templateId,
 title,
 description,
 category,
 default_assignee_role: defaultAssigneeRole,
 due_days_offset: dueDaysOffset ? parseInt(dueDaysOffset) : null,
 sort_order: sortOrder ? parseInt(sortOrder) : 99,
 is_required: isRequired,
 });
 if (error) {
 redirect(`/dashboard/hr/hr-plus-onboarding/templates/${templateId}?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath(`/dashboard/hr/hr-plus-onboarding/templates/${templateId}`);
 redirect(`/dashboard/hr/hr-plus-onboarding/templates/${templateId}?ok=item_added`);
}
async function deleteItem(formData: FormData) {
 "use server";
 const itemId = formData.get("item_id") as string;
 const templateId = formData.get("template_id") as string;
 const supabase = await createClient();
 const { error } = await supabase.from("hr_plus_checklist_template_items").delete().eq("id", itemId);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-onboarding/templates/${templateId}?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath(`/dashboard/hr/hr-plus-onboarding/templates/${templateId}`);
 redirect(`/dashboard/hr/hr-plus-onboarding/templates/${templateId}?ok=item_deleted`);
}
async function updateTemplate(formData: FormData) {
 "use server";
 const templateId = formData.get("template_id") as string;
 const name = (formData.get("name") as string)?.trim();
 const description = (formData.get("description") as string)?.trim() || null;
 const isDefault = formData.get("is_default") === "on";
 if (!name) {
 redirect(`/dashboard/hr/hr-plus-onboarding/templates/${templateId}?error=missing_name`);
 }
 const supabase = await createClient();
 const { error } = await supabase.from("hr_plus_checklist_templates").update({ name, description, is_default: isDefault }).eq("id", templateId);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-onboarding/templates/${templateId}?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath(`/dashboard/hr/hr-plus-onboarding/templates/${templateId}`);
 redirect(`/dashboard/hr/hr-plus-onboarding/templates/${templateId}?ok=template_updated`);
}
export default async function TemplateDetailPage({
 params,
 searchParams,
}: {
 params: Promise<{ templateId: string }>;
 searchParams?: Record<string, string | string[] | undefined>;
}) {
 const { templateId } = await params;
 const sp = (await Promise.resolve(searchParams)) ?? {};
 const ok = typeof sp.ok === "string" ? sp.ok : null;
 const error = typeof sp.error === "string" ? sp.error : null;
 const { t } = await getServerTranslator();
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) redirect("/auth/login");
 // Role check
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", auth.user.id);
 const roleNames = ((roleRes ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, auth.user?.email ?? null)) redirect("/dashboard");
 // HR+ check
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 // Fetch template + items
 const [templateRes, itemsRes] = await Promise.all([
 supabase.from("hr_plus_checklist_templates").select("*").eq("id", templateId).single(),
 supabase.from("hr_plus_checklist_template_items").select("*").eq("template_id", templateId).order("sort_order").order("title"),
 ]);
 const template = templateRes.data as Template | null;
 if (!template) {
 redirect("/dashboard/hr/hr-plus-onboarding?error=template_not_found");
 }
 const items = (itemsRes.data ?? []) as TemplateItem[];
 // Group items by category
 const categories = [...new Set(items.map(i => i.category ?? "Sonstiges"))];
 return (
 <div className="space-y-6">
 {ok ? (
 <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
 ✓ {ok === "item_added" ? t("dashboard.personnel.hrPlus.onboarding.successItemAdded") : ok === "item_deleted" ? t("dashboard.personnel.hrPlus.onboarding.successItemDeleted") : ok === "template_updated" ? t("dashboard.personnel.hrPlus.onboarding.successTemplateUpdated") : t("dashboard.personnel.hrPlus.onboarding.successSuccess")}
 </div>
 ) : null}
 {error ? (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 ✗ {decodeURIComponent(error)}
 </div>
 ) : null}
 <div className="flex items-start justify-between gap-4">
 <div>
 <div className="flex items-center gap-2">
 <ShellPageTitle title={<>{t("dashboard.personnel.hrPlus.onboarding.templatePrefix")}: {template.name}</>} />
 <span className={`rounded px-2 py-0.5 text-xs ${template.checklist_type === "ONBOARDING" ? "ui-status ui-status--ok" : template.checklist_type === "OFFBOARDING" ? "ui-status ui-status--warn" : "bg-[var(--color-neutral-100)]"}`}>
 {getTypeLabel(t, template.checklist_type)}
 </span>
 <span className="rounded bg-[var(--theme-badge-soft-bg)] px-2 py-0.5 text-company-primary text-xs font-medium">{t("dashboard.personnel.hrPlus.label")}</span>
 </div>
 {template.description && <p className="text-sm text-[var(--shell-text-secondary)] mt-1">{template.description}</p>}
 </div>
  </div>
 {/* Template Settings */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-sm font-medium mb-3">{t("dashboard.personnel.hrPlus.onboarding.templateSettings")}</div>
 <form action={updateTemplate} className="grid grid-cols-1 md:grid-cols-4 gap-4">
 <input type="hidden" name="template_id" value={template.id} />
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.nameRequired")}</div>
 <Input name="name" defaultValue={template.name} required className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.description")}</div>
 <Input name="description" defaultValue={template.description ?? ""} className="w-full"  />
 </label>
 <div className="flex items-end gap-3">
 <label className="text-sm flex items-center gap-2">
 <input type="checkbox" name="is_default" defaultChecked={template.is_default}  className="size-4 rounded-[5px] border border-input" />
 <span>{t("dashboard.personnel.hrPlus.onboarding.defaultTemplate")}</span>
 </label>
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("common.save")}
 </Button>
 </div>
 </form>
 </div>
 {/* Items grouped by category */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
 <div className="border-b px-4 py-3 flex items-center justify-between">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.onboarding.checklistItemsCount", { count: items.length })}</div>
 </div>
 {items.length === 0 ? (
 <div className="p-6 text-center text-[var(--shell-text-muted)] text-sm">
 {t("dashboard.personnel.hrPlus.onboarding.noItems")}
 </div>
 ) : (
 <div className="divide-y">
 {categories.map(cat => {
 const catItems = items.filter(i => (i.category ?? "Sonstiges") === cat);
 return (
 <div key={cat}>
 <div className="bg-[var(--color-neutral-100)] px-4 py-2 text-xs font-medium text-[var(--shell-text-secondary)] uppercase tracking-wider">
 {getCategoryLabel(t, cat)} ({catItems.length})
 </div>
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-4 py-1.5 font-medium text-xs w-8">#</th>
 <th className="px-4 py-1.5 font-medium text-xs">{t("dashboard.personnel.hrPlus.onboarding.tasks.headerTask")}</th>
 <th className="px-4 py-1.5 font-medium text-xs">{t("dashboard.personnel.hrPlus.onboarding.tasks.headerOwner")}</th>
 <th className="px-4 py-1.5 font-medium text-xs">{t("dashboard.personnel.hrPlus.onboarding.tasks.headerDays")}</th>
 <th className="px-4 py-1.5 font-medium text-xs">{t("dashboard.personnel.hrPlus.onboarding.tasks.headerRequired")}</th>
 <th className="px-4 py-1.5 font-medium text-xs"></th>
 </tr>
 </thead>
 <tbody>
 {catItems.map(item => (
 <tr key={item.id} className="border-t hover:bg-[var(--shell-nav-hover-bg)]">
 <td className="px-4 py-2 text-[var(--shell-text-muted)]">{item.sort_order}</td>
 <td className="px-4 py-2">
 <div className="font-medium">{item.title}</div>
 {item.description && <div className="text-xs text-[var(--shell-text-muted)]">{item.description}</div>}
 </td>
 <td className="px-4 py-2 text-[var(--shell-text-secondary)]">{item.default_assignee_role ?? "—"}</td>
 <td className="px-4 py-2 text-[var(--shell-text-secondary)]">
 {item.due_days_offset !== null ? (
 <span className={item.due_days_offset < 0 ? "text-[var(--status-warn-fg)]" : "text-company-primary"}>
 {item.due_days_offset > 0 ? "+" : ""}{item.due_days_offset}
 </span>
 ) : "—"}
 </td>
 <td className="px-4 py-2">
 {item.is_required ? (
 <span className="ui-status ui-status--bad">{t("dashboard.personnel.hrPlus.onboarding.tasks.headerRequired")}</span>
 ) : (
 <span className="text-[var(--shell-text-muted)] text-xs">{t("common.optional")}</span>
 )}
 </td>
 <td className="px-4 py-2">
 <form action={deleteItem} className="inline">
 <input type="hidden" name="item_id" value={item.id} />
 <input type="hidden" name="template_id" value={template.id} />
 <button type="submit" className="text-xs text-[var(--status-bad-fg)] hover:underline">
 {t("common.delete")}
 </button>
 </form>
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 );
 })}
 </div>
 )}
 </div>
 {/* Add Item Form */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-sm font-medium mb-3">{t("dashboard.personnel.hrPlus.onboarding.addItem")}</div>
 <form action={addItem} className="space-y-3">
 <input type="hidden" name="template_id" value={template.id} />
 <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
 <label className="text-sm md:col-span-2">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.taskTitle")}</div>
 <Input name="title" required className="w-full" placeholder={t("dashboard.personnel.hrPlus.onboarding.taskPlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.category")}</div>
 <NativeSelect name="category" className="w-full">
 <option value="">{t("common.none")}</option>
 {CATEGORY_OPTIONS.map(c => <option key={c} value={c}>{getCategoryLabel(t, c)}</option>)}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.assigneeRole")}</div>
 <NativeSelect name="default_assignee_role" className="w-full">
 <option value="">{t("common.none")}</option>
 {ROLE_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
 </NativeSelect>
 </label>
 </div>
 <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
 <label className="text-sm md:col-span-2">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.description")}</div>
 <Input name="description" className="w-full" placeholder={t("dashboard.personnel.hrPlus.onboarding.descriptionPlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.daysOffset")}</div>
 <Input name="due_days_offset" type="number" className="w-full" placeholder={t("dashboard.personnel.hrPlus.onboarding.daysOffsetPlaceholder")}  />
 <div className="text-xs text-[var(--shell-text-muted)] mt-0.5">{t("dashboard.personnel.hrPlus.onboarding.dayOffsetHint")}</div>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.onboarding.sortOrder")}</div>
 <Input name="sort_order" type="number" defaultValue={items.length + 1} className="w-full"  />
 </label>
 </div>
 <div className="flex items-center gap-4">
 <label className="flex items-center gap-2 text-sm cursor-pointer">
 <input type="checkbox" name="is_required" defaultChecked  className="size-4 rounded-[5px] border border-input" />
 <span>{t("dashboard.personnel.hrPlus.onboarding.requiredElement")}</span>
 </label>
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("common.add")}
 </Button>
 </div>
 </form>
 </div>
 </div>
 );
}
