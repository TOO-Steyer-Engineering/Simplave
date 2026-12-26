import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { createClient } from "@/lib/database/server";
import Link from "next/link";
import { getServerTranslator } from "@/i18n/server";
import { listCostCenters } from "@/lib/cost-centers/list-cost-centers";
import { createEmployee } from "./actions";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { employeeFormErrorMessageKey } from "@/lib/hr/employee-form-error";
import { peekCoreSequenceNumber } from "@/lib/sequences/peek";
import { ensureDefaultNumberSequences } from "@/lib/sequences/ensure-defaults.server";
export default async function NewEmployeePage({
 searchParams,
}: {
 searchParams?: Promise<Record<string, string | string[] | undefined>> | Record<string, string | string[] | undefined>;
}) {
 const sp = (await Promise.resolve(searchParams)) ?? {};
 const errorRaw = Array.isArray(sp.error) ? sp.error[0] : sp.error;
 const errorCode = typeof errorRaw === "string" ? errorRaw.trim() : "";
 const supabase = await createClient();
 const {
 data: { user },
 } = await supabase.auth.getUser();
 if (!user) redirect("/auth");
 // Check roles
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as { roles: { name: string }[] | null }[])
 .flatMap((r) => r.roles ?? [])
 .map((r) => r.name);
 const canCreate = roleNames.includes("admin") || roleNames.includes("hr");
 if (!canCreate) redirect("/dashboard/hr/hr-core-employees");
 await ensureDefaultNumberSequences(supabase);
 const { t, locale } = await getServerTranslator();
 // Fetch lookup data
 const [deptRes, locRes, mgrRes, costCenterRows, suggestedEmployeeNumber] = await Promise.all([
 supabase.from("departments").select("id,name").order("name"),
 supabase.from("locations").select("id,name").order("name"),
 supabase.from("hr_core_employees").select("id,first_name,last_name,employee_number").order("last_name"),
 listCostCenters(supabase, { locale, activeOnly: true }),
 peekCoreSequenceNumber(supabase, "employee").catch(() => null),
 ]);
 const departments = (deptRes.data ?? []) as { id: string; name: string }[];
 const locations = (locRes.data ?? []) as { id: string; name: string }[];
 const managers = (mgrRes.data ?? []) as { id: string; first_name: string; last_name: string; employee_number: string | null }[];
 const costCenters = costCenterRows.map((c) => ({ id: c.id, code: c.code, name: c.name }));
 const BASE = "dashboard.personnel.hrCore.employees";
 const errorKey = employeeFormErrorMessageKey(errorCode);
 return (
 <TreePageMain>
 <TreePageHeader title={t(`${BASE}.form.newEmployee`)} />
 <TreePageSection>
 <div className="space-y-6">
 <div className="flex items-center justify-between gap-4">
 <p className="text-sm text-muted-foreground">{t(`${BASE}.form.requiredHint`)}</p>
 <Link href="/dashboard/hr/hr-core-employees" className={buttonClasses({ variant: "outline", size: "sm" })}>
 {t(`${BASE}.form.cancel`)}
 </Link>
 </div>
 {errorCode ? (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 {errorKey ? t(`${BASE}.${errorKey}`) : decodeURIComponent(errorCode)}
 </div>
 ) : null}
 <form action={createEmployee} className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-6 space-y-6">
 {/* Stammdaten */}
 <section>
 <h2 className="text-lg font-medium mb-4">{t(`${BASE}.form.masterData`)}</h2>
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.firstNameRequired`)}</div>
 <Input
 name="first_name"
 required className="w-full"
 placeholder={t(`${BASE}.form.placeholderFirstName`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.lastNameRequired`)}</div>
 <Input
 name="last_name"
 required className="w-full"
 placeholder={t(`${BASE}.form.placeholderLastName`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.personalNumber`)}</div>
 <Input
 name="employee_number" className="w-full"
 defaultValue={suggestedEmployeeNumber ?? ""}
 placeholder={suggestedEmployeeNumber ?? t(`${BASE}.form.placeholderEmployeeNumber`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.code`)}</div>
 <Input
 name="code" className="w-full"
 placeholder={t(`${BASE}.form.placeholderCode`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.loginEmail`)}</div>
 <Input
 type="email"
 name="email" className="w-full"
 placeholder={t(`${BASE}.form.placeholderEmail`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.workEmail`)}</div>
 <Input
 type="email"
 name="work_email" className="w-full"
 placeholder={t(`${BASE}.form.placeholderEmail`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.phone`)}</div>
 <Input
 name="phone" className="w-full"
 placeholder={t(`${BASE}.form.placeholderPhone`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.jobTitle`)}</div>
 <Input
 name="job_title" className="w-full"
 placeholder={t(`${BASE}.form.placeholderJobTitle`)}
  />
 </label>
 </div>
 </section>
 {/* Organisation */}
 <section>
 <h2 className="text-lg font-medium mb-4">{t(`${BASE}.form.organization`)}</h2>
 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.department`)}</div>
 <NativeSelect name="department_id" className="w-full">
 <option value="">—</option>
 {departments.map((d) => (
 <option key={d.id} value={d.id}>{d.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.location`)}</div>
 <NativeSelect name="location_id" className="w-full">
 <option value="">—</option>
 {locations.map((l) => (
 <option key={l.id} value={l.id}>{l.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.manager`)}</div>
 <NativeSelect name="manager_employee_id" className="w-full">
 <option value="">—</option>
 {managers.map((m) => {
 const name = [m.last_name, m.first_name].filter(Boolean).join(", ");
 const label = m.employee_number ? `${name} (${m.employee_number})` : name;
 return (
 <option key={m.id} value={m.id}>{label}</option>
 );
 })}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.costCenter`)}</div>
 <NativeSelect name="cost_center_id" className="w-full">
 <option value="">—</option>
 {costCenters.map((c) => (
 <option key={c.id} value={c.id}>{c.code ? `${c.code} - ${c.name}` : c.name}</option>
 ))}
 </NativeSelect>
 </label>
 </div>
 </section>
 {/* Status */}
 <section>
 <h2 className="text-lg font-medium mb-4">{t(`${BASE}.form.status`)}</h2>
 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.status`)}</div>
 <NativeSelect name="status" className="w-full">
 <option value="ACTIVE">{t(`${BASE}.status.ACTIVE`)}</option>
 <option value="ONBOARDING">{t(`${BASE}.status.ONBOARDING`)}</option>
 <option value="OFFBOARDING">{t(`${BASE}.status.OFFBOARDING`)}</option>
 <option value="INACTIVE">{t(`${BASE}.status.INACTIVE`)}</option>
 </NativeSelect>
 </label>
 <label className="text-sm flex items-center gap-2 pt-6">
 <input type="checkbox" name="is_active" defaultChecked  className="size-4 rounded-[5px] border border-input" />
 <span>{t(`${BASE}.status.active`)}</span>
 </label>
 </div>
 </section>
 <div className="flex gap-3 pt-4 border-t">
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t(`${BASE}.form.createEmployee`)}
 </Button>
 <Link href="/dashboard/hr/hr-core-employees" className={buttonClasses({ variant: "outline", size: "sm" })}>
 {t(`${BASE}.form.cancel`)}
 </Link>
 </div>
 </form>
 </div>
 </TreePageSection>
 </TreePageMain>
 );
}
