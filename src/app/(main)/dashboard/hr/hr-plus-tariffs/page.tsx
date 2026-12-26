import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import { getServerTranslator } from "@/i18n/server";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
type CollectiveAgreement = {
 id: string;
 code: string;
 name: string;
 description: string | null;
 is_active: boolean;
};
type PayGradeDefinition = {
 id: string;
 code: string;
 name: string;
 level: number;
 description: string | null;
 min_qualification: string | null;
 collective_agreement_id: string;
};
type PayGradeVersion = {
 id: string;
 version_name: string;
 effective_from: string;
 effective_to: string | null;
 notes: string | null;
 is_draft: boolean;
 created_at: string;
 collective_agreement_id: string;
};
type PayGradeValue = {
 id: string;
 pay_grade_version_id: string;
 pay_grade_definition_id: string;
 experience_level: number;
 base_salary_monthly: number | null;
 base_salary_hourly: number | null;
 overtime_surcharge_percent: number;
 overtime_surcharge_night_percent: number;
 night_surcharge_percent: number;
 sunday_surcharge_percent: number;
 holiday_surcharge_percent: number;
 christmas_bonus_months: number;
 vacation_bonus_months: number;
 annual_bonus_months: number;
 vacation_days_base: number;
 vacation_days_additional: number;
 weekly_hours: number;
 pension_contribution_percent: number;
};
export default async function TariffsPage({
 searchParams,
}: {
 searchParams: Promise<{ ok?: string; error?: string; agreement?: string; version?: string }>;
}) {
 const sp = await searchParams;
 const { t } = await getServerTranslator();
 const supabase = await createClient();
 const {
 data: { user },
 error: userErr,
 } = await supabase.auth.getUser();
 if (userErr || !user) redirect("/auth");
 // HR+ License Check - Block access if not licensed
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 // Check role via user_roles table
 type RoleJoinRow = { roles: { name: string }[] | null };
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = ((roleRes ?? []) as unknown as RoleJoinRow[])
 .flatMap((r) => r.roles ?? [])
 .map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (!canAccess) {
 return (
 <div className="space-y-4">
 <ShellPageTitle title={t("dashboard.personnel.hrPlus.tariffs.title")} />
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-6">
 <p className="text-[var(--status-bad-fg)]">{t("common.accessDenied")}</p>
 </div>
 </div>
 );
 }
 // Fetch data
 const [agreementsRes, definitionsRes, versionsRes, valuesRes] = await Promise.all([
 supabase.from("hr_plus_collective_agreements").select("*").order("name"),
 supabase.from("hr_plus_pay_grade_definitions").select("*").order("level"),
 supabase.from("hr_plus_pay_grade_versions").select("*").order("effective_from", { ascending: false }),
 supabase.from("hr_plus_pay_grade_values").select("*"),
 ]);
 const agreements = (agreementsRes.data ?? []) as CollectiveAgreement[];
 const definitions = (definitionsRes.data ?? []) as PayGradeDefinition[];
 const versions = (versionsRes.data ?? []) as PayGradeVersion[];
 const values = (valuesRes.data ?? []) as PayGradeValue[];
 const selectedAgreementId = sp.agreement || agreements[0]?.id;
 const selectedAgreement = agreements.find((a) => a.id === selectedAgreementId);
 const agreementDefinitions = definitions.filter((d) => d.collective_agreement_id === selectedAgreementId);
 const agreementVersions = versions.filter((v) => v.collective_agreement_id === selectedAgreementId);
 const selectedVersionId = sp.version || agreementVersions[0]?.id;
 const selectedVersion = agreementVersions.find((v) => v.id === selectedVersionId);
 const versionValues = values.filter((v) => v.pay_grade_version_id === selectedVersionId);
 const today = new Date().toISOString().slice(0, 10);
 // Server Actions
 async function createAgreement(formData: FormData) {
 "use server";
 const code = (formData.get("code") as string)?.trim();
 const name = (formData.get("name") as string)?.trim();
 const description = (formData.get("description") as string)?.trim() || null;
if (!code || !name) {
 redirect("/dashboard/hr/hr-plus-tariffs?error=required_fields");
}
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) redirect("/auth");
 const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
 if (!profile?.tenant_id) redirect("/dashboard/hr/hr-plus-tariffs?error=no_tenant");
 const { error } = await supabase.from("hr_plus_collective_agreements").insert({
 tenant_id: profile.tenant_id,
 code,
 name,
 description,
 });
 if (error) {
 redirect(`/dashboard/hr/hr-plus-tariffs?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-tariffs");
 redirect("/dashboard/hr/hr-plus-tariffs?ok=agreement_created");
 }
 async function createDefinition(formData: FormData) {
 "use server";
 const agreement_id = formData.get("agreement_id") as string;
 const code = (formData.get("code") as string)?.trim();
 const name = (formData.get("name") as string)?.trim();
 const level = parseInt(formData.get("level") as string) || 1;
 const description = (formData.get("description") as string)?.trim() || null;
 const min_qualification = (formData.get("min_qualification") as string)?.trim() || null;
if (!code || !name || !agreement_id) {
 redirect("/dashboard/hr/hr-plus-tariffs?error=required_fields");
}
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) redirect("/auth");
 const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
 if (!profile?.tenant_id) redirect("/dashboard/hr/hr-plus-tariffs?error=no_tenant");
 const { error } = await supabase.from("hr_plus_pay_grade_definitions").insert({
 tenant_id: profile.tenant_id,
 collective_agreement_id: agreement_id,
 code,
 name,
 level,
 description,
 min_qualification,
 });
 if (error) {
 redirect(`/dashboard/hr/hr-plus-tariffs?error=${encodeURIComponent(error.message)}&agreement=${agreement_id}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-tariffs");
 redirect(`/dashboard/hr/hr-plus-tariffs?ok=definition_created&agreement=${agreement_id}`);
 }
 async function createVersion(formData: FormData) {
 "use server";
 const agreement_id = formData.get("agreement_id") as string;
 const version_name = (formData.get("version_name") as string)?.trim();
 const effective_from = formData.get("effective_from") as string;
 const notes = (formData.get("notes") as string)?.trim() || null;
if (!version_name || !effective_from || !agreement_id) {
 redirect("/dashboard/hr/hr-plus-tariffs?error=required_fields");
}
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) redirect("/auth");
 const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
 if (!profile?.tenant_id) redirect("/dashboard/hr/hr-plus-tariffs?error=no_tenant");
 const { data: newVersion, error } = await supabase.from("hr_plus_pay_grade_versions").insert({
 tenant_id: profile.tenant_id,
 collective_agreement_id: agreement_id,
 version_name,
 effective_from,
 notes,
 is_draft: true,
 created_by: user.id,
 }).select().single();
 if (error) {
 redirect(`/dashboard/hr/hr-plus-tariffs?error=${encodeURIComponent(error.message)}&agreement=${agreement_id}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-tariffs");
 redirect(`/dashboard/hr/hr-plus-tariffs?ok=version_created&agreement=${agreement_id}&version=${newVersion.id}`);
 }
 async function saveValues(formData: FormData) {
 "use server";
 const version_id = formData.get("version_id") as string;
 const agreement_id = formData.get("agreement_id") as string;
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) redirect("/auth");
 const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
 if (!profile?.tenant_id) redirect("/dashboard/hr/hr-plus-tariffs?error=no_tenant");
 // Get all definition IDs from form
 const entries = Array.from(formData.entries());
 const valueUpdates: Record<string, Record<string, string>> = {};
 for (const [key, value] of entries) {
 if (key.startsWith("val_")) {
 // Format: val_<definitionId>_<field>
 const parts = key.split("_");
 const defId = parts[1];
 const field = parts.slice(2).join("_");
 if (!valueUpdates[defId]) valueUpdates[defId] = {};
 valueUpdates[defId][field] = value as string;
 }
 }
 // Upsert values for each definition
 for (const [defId, fields] of Object.entries(valueUpdates)) {
 const upsertData = {
 tenant_id: profile.tenant_id,
 pay_grade_version_id: version_id,
 pay_grade_definition_id: defId,
 experience_level: 1,
 base_salary_monthly: parseFloat(fields.base_salary_monthly) || null,
 base_salary_hourly: parseFloat(fields.base_salary_hourly) || null,
 overtime_surcharge_percent: parseFloat(fields.overtime_surcharge_percent) || 25,
 overtime_surcharge_night_percent: parseFloat(fields.overtime_surcharge_night_percent) || 50,
 night_surcharge_percent: parseFloat(fields.night_surcharge_percent) || 25,
 sunday_surcharge_percent: parseFloat(fields.sunday_surcharge_percent) || 50,
 holiday_surcharge_percent: parseFloat(fields.holiday_surcharge_percent) || 100,
 christmas_bonus_months: parseFloat(fields.christmas_bonus_months) || 0,
 vacation_bonus_months: parseFloat(fields.vacation_bonus_months) || 0,
 annual_bonus_months: parseFloat(fields.annual_bonus_months) || 0,
 vacation_days_base: parseInt(fields.vacation_days_base) || 30,
 vacation_days_additional: parseInt(fields.vacation_days_additional) || 0,
 weekly_hours: parseFloat(fields.weekly_hours) || 40,
 pension_contribution_percent: parseFloat(fields.pension_contribution_percent) || 0,
 };
 // Check if exists
 const { data: existing } = await supabase
 .from("hr_plus_pay_grade_values")
 .select("id")
 .eq("pay_grade_version_id", version_id)
 .eq("pay_grade_definition_id", defId)
 .eq("experience_level", 1)
 .maybeSingle();
 if (existing) {
 await supabase.from("hr_plus_pay_grade_values").update(upsertData).eq("id", existing.id);
 } else {
 await supabase.from("hr_plus_pay_grade_values").insert(upsertData);
 }
 }
 revalidatePath("/dashboard/hr/hr-plus-tariffs");
 redirect(`/dashboard/hr/hr-plus-tariffs?ok=values_saved&agreement=${agreement_id}&version=${version_id}`);
 }
 async function activateVersion(formData: FormData) {
 "use server";
 const version_id = formData.get("version_id") as string;
 const agreement_id = formData.get("agreement_id") as string;
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) redirect("/auth");
 // Get the version to activate
 const { data: version } = await supabase
 .from("hr_plus_pay_grade_versions")
 .select("*")
 .eq("id", version_id)
 .single();
 if (!version) {
 redirect(`/dashboard/hr/hr-plus-tariffs?error=version_not_found&agreement=${agreement_id}`);
 }
 // Set effective_to on previous active versions for this agreement
 await supabase
 .from("hr_plus_pay_grade_versions")
 .update({ effective_to: version.effective_from })
 .eq("collective_agreement_id", agreement_id)
 .eq("is_draft", false)
 .is("effective_to", null);
 // Activate this version
 await supabase
 .from("hr_plus_pay_grade_versions")
 .update({
 is_draft: false,
 approved_at: new Date().toISOString(),
 approved_by: user.id,
 })
 .eq("id", version_id);
 revalidatePath("/dashboard/hr/hr-plus-tariffs");
 redirect(`/dashboard/hr/hr-plus-tariffs?ok=version_activated&agreement=${agreement_id}&version=${version_id}`);
 }
 function getValueForDefinition(defId: string): PayGradeValue | undefined {
 return versionValues.find((v) => v.pay_grade_definition_id === defId);
 }
 return (
 <div className="space-y-6">
<ShellPageTitle title={t("dashboard.personnel.hrPlus.tariffs.title")} description={t("dashboard.personnel.hrPlus.tariffs.agreements")} />
  
 {/* Feedback */}
 {sp.ok && (
 <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
 {sp.ok === "agreement_created" && t("dashboard.personnel.hrPlus.tariffs.successAgreementCreated")}
 {sp.ok === "definition_created" && t("dashboard.personnel.hrPlus.tariffs.successDefinitionCreated")}
 {sp.ok === "version_created" && t("dashboard.personnel.hrPlus.tariffs.successVersionCreated")}
 {sp.ok === "values_saved" && t("dashboard.personnel.hrPlus.tariffs.successValuesSaved")}
 {sp.ok === "version_activated" && t("dashboard.personnel.hrPlus.tariffs.successVersionActivated")}
 </div>
 )}
 {sp.error && (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 {sp.error === "required_fields" && t("dashboard.personnel.hrPlus.tariffs.errors.requiredFields")}
 {sp.error === "no_tenant" && t("dashboard.personnel.hrPlus.tariffs.errors.noTenant")}
 {sp.error === "version_not_found" && t("dashboard.personnel.hrPlus.tariffs.errors.versionNotFound")}
 {!["required_fields", "no_tenant", "version_not_found"].includes(sp.error) && decodeURIComponent(sp.error)}
 </div>
 )}
 {/* Agreement Selector */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("dashboard.personnel.hrPlus.tariffs.agreements")}</h2>
 <div className="flex flex-wrap gap-2 mb-4">
 {agreements.map((a) => (
 <Link
 key={a.id}
 href={`/dashboard/hr/hr-plus-tariffs?agreement=${a.id}`}
 className={`rounded px-3 py-1.5 text-sm border ${
 a.id === selectedAgreementId ? "bg-company-primary text-white border-company-primary" : "bg-[var(--shell-card-bg)] hover:bg-[var(--shell-nav-hover-bg)]"
 }`}
 >
 {a.code}: {a.name}
 </Link>
 ))}
 </div>
 {/* Create New Agreement */}
 <details className="border-t pt-4">
 <summary className="cursor-pointer text-sm text-company-primary font-medium">+ {t("dashboard.personnel.hrPlus.tariffs.createAgreement")}</summary>
 <form action={createAgreement} className="mt-4 space-y-4">
 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.tariffs.codeLabel")}</div>
 <Input type="text" name="code" required className="w-full" placeholder={t("dashboard.personnel.hrPlus.tariffs.codePlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.tariffs.fields.nameRequired")}</div>
 <Input type="text" name="name" required className="w-full" placeholder={t("dashboard.personnel.hrPlus.tariffs.namePlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.tariffs.fields.description")}</div>
 <Input type="text" name="description" className="w-full"  />
 </label>
 </div>
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("dashboard.personnel.hrPlus.tariffs.createAgreementButton")}
 </Button>
 </form>
 </details>
 </div>
 {selectedAgreement && (
 <>
 {/* Pay Grade Definitions */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">
 {t("dashboard.personnel.hrPlus.tariffs.payGrades")} — {selectedAgreement.name}
 </h2>
 {agreementDefinitions.length === 0 ? (
 <p className="text-sm text-[var(--shell-text-muted)] mb-4">{t("dashboard.personnel.hrPlus.tariffs.noPayGrades")}</p>
 ) : (
 <div className="overflow-x-auto mb-4">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.tariffs.level")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.tariffs.codeLabel")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.tariffs.designation")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.tariffs.minQualification")}</th>
 </tr>
 </thead>
 <tbody className="divide-y">
 {agreementDefinitions.map((d) => (
 <tr key={d.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
 <td className="px-3 py-2">{d.level}</td>
 <td className="px-3 py-2 font-medium">{d.code}</td>
 <td className="px-3 py-2">{d.name}</td>
 <td className="px-3 py-2 text-[var(--shell-text-muted)]">{d.min_qualification || "—"}</td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 )}
 <details>
 <summary className="cursor-pointer text-sm text-company-primary font-medium">+ {t("dashboard.personnel.hrPlus.tariffs.newPayGrade")}</summary>
 <form action={createDefinition} className="mt-4 space-y-4">
 <input type="hidden" name="agreement_id" value={selectedAgreementId} />
 <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.tariffs.levelLabel")}</div>
 <Input type="number" name="level" required min="1" defaultValue={agreementDefinitions.length + 1} className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.tariffs.codeLabel")}</div>
 <Input type="text" name="code" required className="w-full" placeholder={t("dashboard.personnel.hrPlus.tariffs.payGradeCodePlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.tariffs.designation")}</div>
 <Input type="text" name="name" required className="w-full" placeholder={t("dashboard.personnel.hrPlus.tariffs.payGradeNamePlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.tariffs.minQualification")}</div>
 <Input type="text" name="min_qualification" className="w-full" placeholder={t("dashboard.personnel.hrPlus.tariffs.minQualPlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.tariffs.fields.description")}</div>
 <Input type="text" name="description" className="w-full"  />
 </label>
 </div>
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("dashboard.personnel.hrPlus.tariffs.createPayGradeButton")}
 </Button>
 </form>
 </details>
 </div>
 {/* Versions */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("dashboard.personnel.hrPlus.tariffs.versionsSection")}</h2>
 {/* Version Selector */}
 <div className="flex flex-wrap gap-2 mb-4">
 {agreementVersions.map((v) => {
 const isActive = !v.is_draft && (v.effective_to === null || v.effective_to >= today);
 const isFuture = v.effective_from > today;
 return (
 <Link
 key={v.id}
 href={`/dashboard/hr/hr-plus-tariffs?agreement=${selectedAgreementId}&version=${v.id}`}
 className={`rounded px-3 py-1.5 text-sm border flex items-center gap-2 ${
 v.id === selectedVersionId
 ? "bg-company-primary text-white border-company-primary"
 : "bg-[var(--shell-card-bg)] hover:bg-[var(--shell-nav-hover-bg)]"
 }`}
 >
 {v.version_name}
 {v.is_draft && <span className="text-xs opacity-75">({t("dashboard.personnel.hrPlus.tariffs.draft")})</span>}
 {!v.is_draft && isActive && !isFuture && <span className="text-xs opacity-75">({t("dashboard.personnel.hrPlus.tariffs.active")})</span>}
 {!v.is_draft && isFuture && <span className="text-xs opacity-75">({t("dashboard.personnel.hrPlus.tariffs.from")} {v.effective_from})</span>}
 </Link>
 );
 })}
 </div>
 {/* Create New Version */}
 <details className="mb-4">
 <summary className="cursor-pointer text-sm text-company-primary font-medium">+ {t("dashboard.personnel.hrPlus.tariffs.newVersion")}</summary>
 <form action={createVersion} className="mt-4 space-y-4">
 <input type="hidden" name="agreement_id" value={selectedAgreementId} />
 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.tariffs.versionNameLabel")}</div>
 <Input type="text" name="version_name" required className="w-full" placeholder={t("dashboard.personnel.hrPlus.tariffs.versionNamePlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.tariffs.validFrom")} *</div>
 <DatePicker className="w-full" name="effective_from" required />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.tariffs.versionsFields.note")}</div>
 <Input type="text" name="notes" className="w-full" placeholder={t("dashboard.personnel.hrPlus.tariffs.notesPlaceholder")}  />
 </label>
 </div>
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("dashboard.personnel.hrPlus.tariffs.createVersionButton")}
 </Button>
 </form>
 </details>
 {/* Version Values Editor */}
 {selectedVersion && agreementDefinitions.length > 0 && (
 <div className="border-t pt-4">
 <div className="flex items-center justify-between mb-4">
 <div>
 <h3 className="font-medium">{t("dashboard.personnel.hrPlus.tariffs.valuesFor", { name: selectedVersion.version_name })}</h3>
 <p className="text-xs text-[var(--shell-text-muted)]">
 {t("dashboard.personnel.hrPlus.tariffs.validFrom")}: {selectedVersion.effective_from}
 {selectedVersion.effective_to && ` ${t("dashboard.personnel.hrPlus.tariffs.until")} ${selectedVersion.effective_to}`}
 {selectedVersion.notes && ` • ${selectedVersion.notes}`}
 </p>
 </div>
 {selectedVersion.is_draft && (
 <form action={activateVersion}>
 <input type="hidden" name="version_id" value={selectedVersionId} />
 <input type="hidden" name="agreement_id" value={selectedAgreementId} />
 <Button className={buttonClasses({ variant: "success", size: "sm" })} type="submit">
 {t("dashboard.personnel.hrPlus.tariffs.activateVersion")}
 </Button>
 </form>
 )}
 {!selectedVersion.is_draft && (
 <span className="rounded bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] px-3 py-1 text-sm">
 {t("dashboard.personnel.hrPlus.tariffs.activeSince")} {selectedVersion.effective_from}
 </span>
 )}
 </div>
 <form action={saveValues} className="space-y-4">
 <input type="hidden" name="version_id" value={selectedVersionId} />
 <input type="hidden" name="agreement_id" value={selectedAgreementId} />
 <div className="overflow-x-auto">
 <table className="min-w-full text-sm border">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr>
 <th className="px-3 py-2 text-left font-medium border-b">{t("dashboard.personnel.hrPlus.tariffs.payGrade")}</th>
 <th className="px-3 py-2 text-left font-medium border-b">{t("dashboard.personnel.hrPlus.tariffs.baseSalaryMonthly")}</th>
 <th className="px-3 py-2 text-left font-medium border-b">{t("dashboard.personnel.hrPlus.tariffs.hourlyRate")}</th>
 <th className="px-3 py-2 text-left font-medium border-b">{t("dashboard.personnel.hrPlus.tariffs.weeklyHours")}</th>
 <th className="px-3 py-2 text-left font-medium border-b">{t("dashboard.personnel.hrPlus.tariffs.vacationDays")}</th>
 <th className="px-3 py-2 text-left font-medium border-b">{t("dashboard.personnel.hrPlus.tariffs.overtimeSurcharge")}</th>
 <th className="px-3 py-2 text-left font-medium border-b">{t("dashboard.personnel.hrPlus.tariffs.nightSurcharge")}</th>
 <th className="px-3 py-2 text-left font-medium border-b">{t("dashboard.personnel.hrPlus.tariffs.sundaySurcharge")}</th>
 <th className="px-3 py-2 text-left font-medium border-b">{t("dashboard.personnel.hrPlus.tariffs.holidaySurcharge")}</th>
 <th className="px-3 py-2 text-left font-medium border-b">{t("dashboard.personnel.hrPlus.tariffs.christmasBonus")}</th>
 <th className="px-3 py-2 text-left font-medium border-b">{t("dashboard.personnel.hrPlus.tariffs.vacationBonus")}</th>
 </tr>
 </thead>
 <tbody className="divide-y">
 {agreementDefinitions.map((d) => {
 const val = getValueForDefinition(d.id);
 return (
 <tr key={d.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
 <td className="px-3 py-2 font-medium">{d.code}</td>
 <td className="px-1 py-1">
 <Input
 type="number"
 name={`val_${d.id}_base_salary_monthly`}
 step="0.01"
 defaultValue={val?.base_salary_monthly ?? ""} className="w-24"
 disabled={!selectedVersion.is_draft}
  />
 </td>
 <td className="px-1 py-1">
 <Input
 type="number"
 name={`val_${d.id}_base_salary_hourly`}
 step="0.01"
 defaultValue={val?.base_salary_hourly ?? ""} className="w-20"
 disabled={!selectedVersion.is_draft}
  />
 </td>
 <td className="px-1 py-1">
 <Input
 type="number"
 name={`val_${d.id}_weekly_hours`}
 step="0.5"
 defaultValue={val?.weekly_hours ?? 40} className="w-16"
 disabled={!selectedVersion.is_draft}
  />
 </td>
 <td className="px-1 py-1">
 <Input
 type="number"
 name={`val_${d.id}_vacation_days_base`}
 defaultValue={val?.vacation_days_base ?? 30} className="w-16"
 disabled={!selectedVersion.is_draft}
  />
 </td>
 <td className="px-1 py-1">
 <Input
 type="number"
 name={`val_${d.id}_overtime_surcharge_percent`}
 step="0.1"
 defaultValue={val?.overtime_surcharge_percent ?? 25} className="w-16"
 disabled={!selectedVersion.is_draft}
  />
 </td>
 <td className="px-1 py-1">
 <Input
 type="number"
 name={`val_${d.id}_night_surcharge_percent`}
 step="0.1"
 defaultValue={val?.night_surcharge_percent ?? 25} className="w-16"
 disabled={!selectedVersion.is_draft}
  />
 </td>
 <td className="px-1 py-1">
 <Input
 type="number"
 name={`val_${d.id}_sunday_surcharge_percent`}
 step="0.1"
 defaultValue={val?.sunday_surcharge_percent ?? 50} className="w-16"
 disabled={!selectedVersion.is_draft}
  />
 </td>
 <td className="px-1 py-1">
 <Input
 type="number"
 name={`val_${d.id}_holiday_surcharge_percent`}
 step="0.1"
 defaultValue={val?.holiday_surcharge_percent ?? 100} className="w-16"
 disabled={!selectedVersion.is_draft}
  />
 </td>
 <td className="px-1 py-1">
 <Input
 type="number"
 name={`val_${d.id}_christmas_bonus_months`}
 step="0.1"
 defaultValue={val?.christmas_bonus_months ?? 0} className="w-16"
 placeholder={t("dashboard.personnel.hrPlus.tariffs.placeholders.months")}
 disabled={!selectedVersion.is_draft}
  />
 </td>
 <td className="px-1 py-1">
 <Input
 type="number"
 name={`val_${d.id}_vacation_bonus_months`}
 step="0.1"
 defaultValue={val?.vacation_bonus_months ?? 0} className="w-16"
 placeholder={t("dashboard.personnel.hrPlus.tariffs.placeholders.months")}
 disabled={!selectedVersion.is_draft}
  />
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 {selectedVersion.is_draft && (
 <div className="flex items-center gap-4">
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("common.save")}
 </Button>
 <span className="text-xs text-[var(--shell-text-muted)]">
 {t("dashboard.personnel.hrPlus.tariffs.changesNote")}
 </span>
 </div>
 )}
 </form>
 </div>
 )}
 {!selectedVersion && agreementVersions.length === 0 && (
 <p className="text-sm text-[var(--shell-text-muted)]">
 {t("dashboard.personnel.hrPlus.tariffs.noVersions")}
 </p>
 )}
 </div>
 {/* Info Box */}
 <div className="rounded-[5px] border ui-surface-brand-tint border-[var(--theme-card-accent-border)] p-5">
 <h3 className="font-medium text-company-primary mb-2">{t("dashboard.personnel.hrPlus.tariffs.versioningNote")}</h3>
 <ul className="text-sm text-company-primary space-y-1">
 <li>{t("dashboard.personnel.hrPlus.tariffs.versioning1")}</li>
 <li>{t("dashboard.personnel.hrPlus.tariffs.versioning2")}</li>
 <li>{t("dashboard.personnel.hrPlus.tariffs.versioning3")}</li>
 <li>{t("dashboard.personnel.hrPlus.tariffs.versioning4")}</li>
 <li>{t("dashboard.personnel.hrPlus.tariffs.versioning5")}</li>
 </ul>
 </div>
 </>
 )}
 {agreements.length === 0 && (
 <div className="ui-section p-8 text-center">
 <p className="text-[var(--shell-text-muted)] mb-4">{t("dashboard.personnel.hrPlus.tariffs.noAgreements")}</p>
 <p className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.tariffs.createFirst")}</p>
 </div>
 )}
 </div>
 );
}
