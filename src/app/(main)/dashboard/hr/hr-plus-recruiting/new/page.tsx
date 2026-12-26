import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { createCandidate } from "../actions";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { CurrencyFormField } from "@/components/system/CurrencyCombobox";
type RoleJoinRow = { roles: { name: string }[] | null };
export default async function NewCandidatePage() {
 const { t } = await getServerTranslator();
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) redirect("/auth/login");
 // Check roles
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", auth.user.id);
 const roleNames = ((roleRes ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, auth.user?.email ?? null)) redirect("/dashboard");
 // HR+ License Check
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 // Fetch lookups
 const [deptRes, locRes, empRes] = await Promise.all([
 supabase.from("departments").select("id,name").order("name"),
 supabase.from("locations").select("id,name").order("name"),
 supabase.from("hr_core_employees").select("id,first_name,last_name").eq("is_active", true).order("last_name"),
 ]);
 const departments = (deptRes.data ?? []) as { id: string; name: string }[];
 const locations = (locRes.data ?? []) as { id: string; name: string }[];
 const employees = (empRes.data ?? []) as { id: string; first_name: string; last_name: string }[];
 return (
 <div className="space-y-6">
 <div className="flex items-center justify-between gap-4">
 <div className="flex items-center gap-2">
 <ShellPageTitle title={t("recruiting.newCandidate")} />
 </div>
 <Link href="/dashboard/hr/hr-plus-recruiting" className={buttonClasses({ variant: "outline", size: "sm" })}>
 {t("common.cancel")}
 </Link>
 </div>
 <form action={createCandidate} className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-6 space-y-6">
 {/* Basic Info */}
 <section>
 <h2 className="text-lg font-medium mb-4">{t("dashboard.personnel.hrPlus.recruiting.personalData")}</h2>
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.firstName")} *</div>
 <Input name="first_name" required className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.lastName")} *</div>
 <Input name="last_name" required className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.email")}</div>
 <Input type="email" name="email" className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.phone")}</div>
 <Input name="phone" className="w-full"  />
 </label>
 </div>
 </section>
 {/* Application Details */}
 <section>
 <h2 className="text-lg font-medium mb-4">{t("dashboard.personnel.hrPlus.recruiting.applicationSection")}</h2>
 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t("recruiting.position")}</div>
 <Input name="position_applied" className="w-full" placeholder={t("dashboard.personnel.hrPlus.recruiting.positionPlaceholder")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("hr.department")}</div>
 <NativeSelect name="department_id" className="w-full">
 <option value="">—</option>
 {departments.map((d) => (
 <option key={d.id} value={d.id}>{d.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("hr.location")}</div>
 <NativeSelect name="location_id" className="w-full">
 <option value="">—</option>
 {locations.map((l) => (
 <option key={l.id} value={l.id}>{l.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.source")}</div>
 <NativeSelect name="source" className="w-full">
 <option value="">—</option>
 <option value="Website">{t("dashboard.personnel.hrPlus.recruiting.sourceWebsite")}</option>
 <option value="LinkedIn">{t("dashboard.personnel.hrPlus.recruiting.sourceLinkedIn")}</option>
 <option value="Indeed">{t("dashboard.personnel.hrPlus.recruiting.sourceIndeed")}</option>
 <option value="Stepstone">{t("dashboard.personnel.hrPlus.recruiting.sourceStepstone")}</option>
 <option value="Empfehlung">{t("dashboard.personnel.hrPlus.recruiting.sourceReferral")}</option>
 <option value="Agentur">{t("dashboard.personnel.hrPlus.recruiting.sourceAgency")}</option>
 <option value="Initiativ">{t("dashboard.personnel.hrPlus.recruiting.sourceInitiativ")}</option>
 <option value="Sonstige">{t("dashboard.personnel.hrPlus.recruiting.sourceOther")}</option>
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.referredBy")}</div>
 <NativeSelect name="referral_employee_id" className="w-full">
 <option value="">—</option>
 {employees.map((e) => (
 <option key={e.id} value={e.id}>{e.last_name}, {e.first_name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.earliestStartDate")}</div>
 <DatePicker className="w-full" name="earliest_start_date" />
 </label>
 </div>
 </section>
 {/* Salary Expectations */}
 <section>
 <h2 className="text-lg font-medium mb-4">{t("dashboard.personnel.hrPlus.recruiting.salarySection")}</h2>
 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.minAnnual")}</div>
 <Input type="number" name="salary_expectation_min" className="w-full" placeholder={t("dashboard.personnel.hrPlus.recruiting.salaryPlaceholderMin")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.maxAnnual")}</div>
 <Input type="number" name="salary_expectation_max" className="w-full" placeholder={t("dashboard.personnel.hrPlus.recruiting.salaryPlaceholderMax")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.currency")}</div>
 <CurrencyFormField name="salary_expectation_currency" className="w-full" />
 </label>
 </div>
 </section>
 {/* Notes */}
 <section>
 <h2 className="text-lg font-medium mb-4">{t("dashboard.personnel.hrPlus.recruiting.notesSection")}</h2>
 <label className="text-sm">
 <Textarea name="notes" rows={4} className="w-full" placeholder={t("dashboard.personnel.hrPlus.recruiting.notesPlaceholder")} />
 </label>
 </section>
 <div className="flex gap-3 pt-4 border-t">
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("dashboard.personnel.hrPlus.recruiting.createCandidate")}
 </Button>
 <Link href="/dashboard/hr/hr-plus-recruiting" className={buttonClasses({ variant: "outline", size: "sm" })}>
 {t("common.cancel")}
 </Link>
 </div>
 </form>
 </div>
 );
}
