import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import { getServerTranslator } from "@/i18n/server";
import { QualificationDocUpload, QualificationDocLink } from "./QualificationDocUpload";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { QualificationsBackButton } from "./QualificationsBackButton";
import { Routes } from "@/lib/routes";
type RoleJoinRow = { roles: { name: string }[] | null };
type QualificationCatalog = {
 id: string;
 code: string | null;
 name: string;
 description: string | null;
 category: string | null;
 validity_months: number | null;
 is_mandatory: boolean;
 is_active: boolean;
};
type EmployeeQualification = {
 id: string;
 acquired_at: string | null;
 expires_at: string | null;
 status: string;
 certificate_number: string | null;
 document_path: string | null;
 hr_core_employees: { first_name: string; last_name: string } | null;
 qualification_catalog: { name: string; category: string | null } | null;
};
const STATUS_COLORS: Record<string, string> = {
 VALID: "ui-status ui-status--ok",
 EXPIRING: "ui-status ui-status--warn",
 EXPIRED: "ui-status ui-status--bad",
 PENDING: "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]",
};
function getStatusLabel(t: (k: string) => string, status: string) {
  if (status === "VALID") return t("dashboard.personnel.hrPlus.qualifications.statusValid");
  if (status === "EXPIRING") return t("dashboard.personnel.hrPlus.qualifications.statusExpiring");
  if (status === "EXPIRED") return t("dashboard.personnel.hrPlus.qualifications.statusExpired");
  if (status === "PENDING") return t("dashboard.personnel.hrPlus.qualifications.statusPending");
  return status;
}
function getInspectionTypeLabel(t: (k: string) => string, type: string | null) {
  if (!type) return t("dashboard.personnel.hrPlus.qualifications.inspectionTypeNotRelevant");
  if (type === "INITIAL") return t("dashboard.personnel.hrPlus.qualifications.inspectionTypeInitial");
  if (type === "RENEWAL") return t("dashboard.personnel.hrPlus.qualifications.inspectionTypeRenewal");
  if (type === "ANNUAL_CHECK") return t("dashboard.personnel.hrPlus.qualifications.inspectionTypeAnnual");
  if (type === "INSTRUCTION") return t("dashboard.personnel.hrPlus.qualifications.inspectionTypeInstruction");
  return type;
}
function getCategoryLabel(t: (k: string) => string, cat: string | null) {
  if (!cat) return t("dashboard.personnel.hrPlus.qualifications.categoryNone");
  const map: Record<string, string> = {
    LICENSE_CHECK: "dashboard.personnel.hrPlus.qualifications.categoryLicense",
    CERTIFICATE: "dashboard.personnel.hrPlus.qualifications.categoryCertificate",
    INSTRUCTION: "dashboard.personnel.hrPlus.qualifications.categoryInstruction",
    Führerschein: "dashboard.personnel.hrPlus.qualifications.categoryDrivingLicense",
    Schulung: "dashboard.personnel.hrPlus.qualifications.categoryTraining",
    Sprache: "dashboard.personnel.hrPlus.qualifications.categoryLanguage",
    Software: "dashboard.personnel.hrPlus.qualifications.categorySoftware",
    Sicherheit: "dashboard.personnel.hrPlus.qualifications.categorySafety",
  };
  return map[cat] ? t(map[cat]) : cat;
}
async function initializeDefaultQualifications() {
 "use server";
 const supabase = await createClient();
 const { error } = await supabase.rpc("seed_default_qualifications");
 if (error) {
 redirect(`/dashboard/hr/hr-plus-qualifications?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-qualifications");
 redirect("/dashboard/hr/hr-plus-qualifications?ok=defaults_seeded");
}
async function createQualification(formData: FormData) {
 "use server";
 const name = (formData.get("name") as string)?.trim();
 const code = (formData.get("code") as string)?.trim() || null;
 const category = (formData.get("category") as string)?.trim() || null;
 const validityMonths = formData.get("validity_months") as string;
 const isMandatory = formData.get("is_mandatory") === "on";
 if (!name) {
 redirect("/dashboard/hr/hr-plus-qualifications?error=missing_name");
 }
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const { error } = await supabase.from("hr_plus_qualification_catalog").insert({
 tenant_id: tenantData,
 name,
 code,
 category,
 validity_months: validityMonths ? parseInt(validityMonths) : null,
 is_mandatory: isMandatory,
 });
 if (error) {
 redirect(`/dashboard/hr/hr-plus-qualifications?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-qualifications");
 redirect("/dashboard/hr/hr-plus-qualifications?ok=created");
}
async function assignQualification(formData: FormData) {
 "use server";
 const employeeId = formData.get("employee_id") as string;
 const qualificationId = formData.get("qualification_id") as string;
 const acquiredAt = formData.get("acquired_at") as string;
 const expiresAt = formData.get("expires_at") as string;
 const certificateNumber = (formData.get("certificate_number") as string)?.trim() || null;
 const controlType = formData.get("control_type") as string || null;
 const conductedByName = (formData.get("conducted_by_name") as string)?.trim() || null;
 const conductedAt = formData.get("conducted_at") as string || null;
 const issuingAuthority = (formData.get("issuing_authority") as string)?.trim() || null;
 const isSafetyRelevant = formData.get("is_safety_relevant") === "on";
 const notes = (formData.get("notes") as string)?.trim() || null;
 if (!employeeId || !qualificationId) {
 redirect("/dashboard/hr/hr-plus-qualifications?error=missing_fields");
 }
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 // Calculate status based on expiry
 let status = "VALID";
 if (expiresAt) {
 const expDate = new Date(expiresAt);
 const now = new Date();
 const daysUntil = Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
 if (daysUntil < 0) status = "EXPIRED";
 else if (daysUntil <= 90) status = "EXPIRING";
 }
 const { error } = await supabase.from("hr_plus_employee_qualifications").insert({
 tenant_id: tenantData,
 employee_id: employeeId,
 qualification_id: qualificationId,
 acquired_at: acquiredAt || null,
 expires_at: expiresAt || null,
 certificate_number: certificateNumber,
 status,
 control_type: controlType,
 conducted_by_name: conductedByName,
 conducted_at: conductedAt,
 issuing_authority: issuingAuthority,
 is_safety_relevant: isSafetyRelevant,
 notes,
 });
 if (error) {
 redirect(`/dashboard/hr/hr-plus-qualifications?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-qualifications");
 redirect("/dashboard/hr/hr-plus-qualifications?ok=assigned");
}
export default async function QualificationsPage({
 searchParams,
}: {
 searchParams?: Record<string, string | string[] | undefined>;
}) {
 const sp = (await Promise.resolve(searchParams)) ?? {};
 const ok = typeof sp.ok === "string" ? sp.ok : null;
 const error = typeof sp.error === "string" ? sp.error : null;
 const statusFilter = typeof sp.status === "string" ? sp.status.toUpperCase() : "";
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
 const [catalogRes, qualsRes, empsRes] = await Promise.all([
 supabase.from("hr_plus_qualification_catalog").select("*").eq("is_active", true).order("category").order("name"),
 supabase
 .from("hr_plus_employee_qualifications")
 .select("*, hr_core_employees(first_name, last_name), qualification_catalog:hr_plus_qualification_catalog(name, category)")
 .order("expires_at", { ascending: true, nullsFirst: false })
 .limit(100),
 supabase.from("hr_core_employees").select("id, first_name, last_name").eq("is_active", true).order("last_name"),
 ]);
 const catalog = (catalogRes.data ?? []) as unknown as QualificationCatalog[];
 const qualifications = (qualsRes.data ?? []) as unknown as EmployeeQualification[];
 const listedQualifications = statusFilter
   ? qualifications.filter((q) => q.status === statusFilter)
   : qualifications;
 const employees = (empsRes.data ?? []) as { id: string; first_name: string; last_name: string }[];
 // Stats
 const validCount = qualifications.filter((q) => q.status === "VALID").length;
 const expiringCount = qualifications.filter((q) => q.status === "EXPIRING").length;
 const expiredCount = qualifications.filter((q) => q.status === "EXPIRED").length;
 // Group by category
 const categories = [...new Set(catalog.map((c) => c.category ?? "Sonstige"))];
 return (
 <div className="space-y-6">
 {ok ? (
 <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
 ✓ {ok === "created" ? t("dashboard.personnel.hrPlus.qualifications.successCreated") : ok === "assigned" ? t("dashboard.personnel.hrPlus.qualifications.successAssigned") : t("dashboard.personnel.hrPlus.qualifications.successSuccess")}
 </div>
 ) : null}
 {error ? (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 ✗ {decodeURIComponent(error)}
 </div>
 ) : null}
 <div className="flex items-center gap-3">
 <QualificationsBackButton />
 <span className="hidden sm:flex rounded bg-[var(--theme-badge-soft-bg)] px-2 py-0.5 text-company-primary text-xs font-medium">{t("dashboard.personnel.hrPlus.label")}</span>
 </div>
 <ShellPageTitle
  trailing={
   <Link href={Routes.hr.qualificationsImport} className={buttonClasses({ variant: "outline", size: "sm" })}>
    {t("dashboard.personnel.hrPlus.qualifications.csvImport")}
   </Link>
  }
 />
 {/* Alerts */}
 {expiringCount > 0 || expiredCount > 0 ? (
 <div className="flex flex-wrap gap-4">
 {expiredCount > 0 ? (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 ⚠️ <strong>{expiredCount}</strong> {t("dashboard.personnel.hrPlus.qualifications.expiredCount", { count: expiredCount })}
 </div>
 ) : null}
 {expiringCount > 0 ? (
 <div className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-3 text-sm text-[var(--status-warn-fg)]">
 ⏰ <strong>{expiringCount}</strong> {t("dashboard.personnel.hrPlus.qualifications.expiringCount", { count: expiringCount })}
 </div>
 ) : null}
 </div>
 ) : null}
 {/* Stats */}
 <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-2xl font-semibold">{catalog.length}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.qualifications.qualificationTypes")}</div>
 </div>
 <Link href={`${Routes.hr.qualifications}?status=VALID`} className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 no-underline">
 <div className="text-2xl font-semibold text-[var(--status-ok-fg)]">{validCount}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.qualifications.validDocs")}</div>
 </Link>
 <Link href={`${Routes.hr.qualifications}?status=EXPIRING`} className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 no-underline">
 <div className="text-2xl font-semibold text-[var(--status-warn-fg)]">{expiringCount}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.qualifications.statusExpiring")}</div>
 </Link>
 <Link href={`${Routes.hr.qualifications}?status=EXPIRED`} className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 no-underline">
 <div className="text-2xl font-semibold text-[var(--status-bad-fg)]">{expiredCount}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.qualifications.statusExpired")}</div>
 </Link>
 </div>
 {/* Assign Qualification */}
 {catalog.length > 0 ? (
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-sm font-medium mb-3">{t("dashboard.personnel.hrPlus.qualifications.assignQualification")}</div>
 <form action={assignQualification} className="space-y-4">
 <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t("hr.employee")} *</div>
 <NativeSelect name="employee_id" required className="w-full">
 <option value="">{t("dashboard.personnel.hrPlus.qualifications.selectPlaceholder")}</option>
 {employees.map((e) => (
 <option key={e.id} value={e.id}>{e.last_name}, {e.first_name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.qualifications.qualificationRequired")}</div>
 <NativeSelect name="qualification_id" required className="w-full">
 <option value="">{t("dashboard.personnel.hrPlus.qualifications.selectPlaceholder")}</option>
 {catalog.map((c) => (
 <option key={c.id} value={c.id}>{c.category ? `[${c.category}] ` : ""}{c.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.qualifications.inspectionType")}</div>
 <NativeSelect name="control_type" className="w-full">
 <option value="">{t("dashboard.personnel.hrPlus.qualifications.inspectionTypeNotRelevant")}</option>
 <option value="INITIAL">{t("dashboard.personnel.hrPlus.qualifications.inspectionTypeInitial")}</option>
 <option value="RENEWAL">{t("dashboard.personnel.hrPlus.qualifications.inspectionTypeRenewal")}</option>
 <option value="ANNUAL_CHECK">{t("dashboard.personnel.hrPlus.qualifications.inspectionTypeAnnual")}</option>
 <option value="INSTRUCTION">{t("dashboard.personnel.hrPlus.qualifications.inspectionTypeInstruction")}</option>
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.qualifications.table.acquiredAt")}</div>
 <DatePicker className="w-full" name="acquired_at" />
 </label>
 </div>
 <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.qualifications.table.expiresAt")}</div>
 <DatePicker className="w-full" name="expires_at" />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.qualifications.performedBy")}</div>
 <Input type="text" name="conducted_by_name" placeholder={t("dashboard.personnel.hrPlus.qualifications.performedByPlaceholder")} className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.qualifications.inspectionDate")}</div>
 <DatePicker className="w-full" name="conducted_at" />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.qualifications.table.certificateNumber")}</div>
 <Input type="text" name="certificate_number" placeholder={t("dashboard.personnel.hrPlus.qualifications.expiresAtPlaceholder")} className="w-full"  />
 </label>
 </div>
 <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t("qualifications.issuingAuthority")}</div>
 <Input type="text" name="issuing_authority" placeholder={t("dashboard.personnel.hrPlus.qualifications.certificateNumberPlaceholder")} className="w-full"  />
 </label>
 <label className="text-sm md:col-span-2">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.qualifications.notes")}</div>
 <Input type="text" name="notes" placeholder={t("dashboard.personnel.hrPlus.qualifications.notesPlaceholder")} className="w-full"  />
 </label>
 <div className="flex items-center gap-4 pt-6">
 <label className="flex items-center gap-2 text-sm cursor-pointer">
 <input type="checkbox" name="is_safety_relevant" className="size-4 rounded-[5px] border border-input" />
 <span>{t("dashboard.personnel.hrPlus.qualifications.safetyRelevant")}</span>
 </label>
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("dashboard.personnel.hrPlus.qualifications.assign")}
 </Button>
 </div>
 </div>
 </form>
 </div>
 ) : null}
 {/* Employee Qualifications */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
 <div className="border-b px-4 py-3">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.qualifications.employeeQualifications")} ({listedQualifications.length})</div>
 </div>
 <div className="overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-4 py-2 font-medium">{t("hr.employee")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.qualifications.table.qualification")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.qualifications.table.catalog")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.qualifications.table.acquiredAt")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.qualifications.table.expiresAt")}</th>
 <th className="px-4 py-2 font-medium">{t("common.status")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.qualifications.table.certificateNumber")}</th>
 </tr>
 </thead>
 <tbody>
 {listedQualifications.length === 0 ? (
 <tr className="border-t">
 <td colSpan={7} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
 {t("dashboard.personnel.hrPlus.qualifications.noQualificationsAssigned")}
 </td>
 </tr>
 ) : (
 listedQualifications.map((q) => {
 const empName = q.hr_core_employees ? `${q.hr_core_employees.last_name}, ${q.hr_core_employees.first_name}` : "—";
 const qualName = q.qualification_catalog?.name ?? "—";
 const category = q.qualification_catalog?.category ?? "—";
 const statusColor = STATUS_COLORS[q.status] ?? "bg-[var(--color-neutral-100)]";
 const statusLabel = getStatusLabel(t, q.status);
 return (
 <tr key={q.id} className="border-t hover:bg-[var(--shell-nav-hover-bg)]">
 <td className="px-4 py-2">{empName}</td>
 <td className="px-4 py-2 font-medium">{qualName}</td>
 <td className="px-4 py-2 text-[var(--shell-text-secondary)]">{category}</td>
 <td className="px-4 py-2 text-[var(--shell-text-secondary)]">{q.acquired_at ?? "—"}</td>
 <td className="px-4 py-2 text-[var(--shell-text-secondary)]">{q.expires_at ?? t("qualifications.unlimited")}</td>
 <td className="px-4 py-2">
 <span className={`rounded px-2 py-0.5 text-xs ${statusColor}`}>{statusLabel}</span>
 </td>
 <td className="px-4 py-2">
 {q.document_path ? (
 <QualificationDocLink qualificationId={q.id} path={q.document_path} />
 ) : (
 <QualificationDocUpload qualificationId={q.id} />
 )}
 </td>
 </tr>
 );
 })
 )}
 </tbody>
 </table>
 </div>
 </div>
 {/* Qualification Catalog */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
 <div className="border-b px-4 py-3 flex items-center justify-between">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.qualifications.catalogSection")} ({catalog.length})</div>
 <form action={initializeDefaultQualifications}>
 <button
 type="submit"
 className="text-xs ui-link"
 title={t("dashboard.personnel.hrPlus.qualifications.addStandardQualificationsHint")}
 >
 {t("dashboard.personnel.hrPlus.qualifications.loadDefaults")}
 </button>
 </form>
 </div>
 {catalog.length === 0 ? (
 <div className="p-4 text-sm text-[var(--shell-text-muted)]">
 {t("dashboard.personnel.hrPlus.qualifications.noQualificationTypes")}
 <form action={initializeDefaultQualifications} className="mt-2 block">
 <button type="submit" className="ui-link text-left">
 {t("dashboard.personnel.hrPlus.qualifications.loadDefaultsTitle")}
 </button>
 </form>
 </div>
 ) : (
 <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
 {catalog.map((c) => (
 <div key={c.id} className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3">
 <div className="flex items-start justify-between gap-2">
 <div>
 <div className="font-medium text-sm">{c.name}</div>
 {c.code ? <div className="text-xs text-[var(--shell-text-muted)]">Code: {c.code}</div> : null}
 </div>
 {c.is_mandatory ? (
 <span className="ui-status ui-status--bad">{t("common.required")}</span>
 ) : null}
 </div>
 {c.category ? <div className="text-xs text-[var(--shell-text-secondary)] mt-1">{t("dashboard.personnel.hrPlus.qualifications.typeCategory")}: {getCategoryLabel(t, c.category)}</div> : null}
 {c.validity_months ? (
 <div className="text-xs text-[var(--shell-text-secondary)] mt-1">{t("dashboard.personnel.hrPlus.qualifications.validityMonths")}: {c.validity_months}</div>
 ) : (
 <div className="text-xs text-[var(--shell-text-secondary)] mt-1">{t("common.none")}</div>
 )}
 </div>
 ))}
 </div>
 )}
 {/* New Qualification Form */}
 <div className="border-t p-4">
 <div className="text-sm font-medium mb-3">{t("dashboard.personnel.hrPlus.qualifications.typeCreateTitle")}</div>
 <form action={createQualification} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t("common.name")} *</div>
 <Input name="name" required className="w-full" placeholder={t("dashboard.personnel.hrPlus.qualifications.typeNamePlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.qualifications.typeCode")}</div>
 <Input name="code" className="w-full" placeholder={t("dashboard.personnel.hrPlus.qualifications.typeCodePlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.qualifications.typeCategory")}</div>
 <NativeSelect name="category" className="w-full">
 <option value="">{t("dashboard.personnel.hrPlus.qualifications.categoryNone")}</option>
 <option value="LICENSE_CHECK">{t("dashboard.personnel.hrPlus.qualifications.categoryLicense")}</option>
 <option value="CERTIFICATE">{t("dashboard.personnel.hrPlus.qualifications.categoryCertificate")}</option>
 <option value="INSTRUCTION">{t("dashboard.personnel.hrPlus.qualifications.categoryInstruction")}</option>
 <option value="Führerschein">{t("dashboard.personnel.hrPlus.qualifications.categoryDrivingLicense")}</option>
 <option value="Schulung">{t("dashboard.personnel.hrPlus.qualifications.categoryTraining")}</option>
 <option value="Sprache">{t("dashboard.personnel.hrPlus.qualifications.categoryLanguage")}</option>
 <option value="Software">{t("dashboard.personnel.hrPlus.qualifications.categorySoftware")}</option>
 <option value="Sicherheit">{t("dashboard.personnel.hrPlus.qualifications.categorySafety")}</option>
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.qualifications.validityMonths")}</div>
 <Input type="number" name="validity_months" className="w-full" placeholder={t("dashboard.personnel.hrPlus.qualifications.validityMonthsPlaceholder")}  />
 </label>
 <div className="flex items-end gap-3">
 <label className="text-sm flex items-center gap-2">
 <input type="checkbox" name="is_mandatory"  className="size-4 rounded-[5px] border border-input" />
 <span>{t("common.required")}</span>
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
