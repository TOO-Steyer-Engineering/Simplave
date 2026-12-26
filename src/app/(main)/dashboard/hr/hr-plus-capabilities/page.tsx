import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { DateTimePicker } from "@/components/ui/datetime-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
type RoleJoinRow = { roles: { name: string }[] | null };
type CapabilityGrant = {
 id: string;
 valid_from: string;
 valid_until: string | null;
 status: string;
 context_type: string | null;
 notes: string | null;
 created_at: string;
 employees: { first_name: string; last_name: string } | null;
 capability_definitions: { code: string; name: string; module: string } | null;
};
type CapabilityDefinition = {
 id: string;
 code: string;
 name: string;
 description: string | null;
 module: string;
 is_sensitive: boolean;
};
type Employee = {
 id: string;
 first_name: string;
 last_name: string;
};
const STATUS_COLORS: Record<string, string> = {
 ACTIVE: "ui-status ui-status--ok",
 EXPIRED: "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]",
 REVOKED: "ui-status ui-status--bad",
};
async function createCapabilityGrant(formData: FormData) {
 "use server";
 const employeeId = formData.get("employee_id") as string;
 const capabilityId = formData.get("capability_id") as string;
 const validUntil = formData.get("valid_until") as string;
 const notes = formData.get("notes") as string;
 if (!employeeId || !capabilityId) {
 redirect("/dashboard/hr/hr-plus-capabilities?error=missing_fields");
 }
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const { error } = await supabase.from("hr_plus_capability_grants").insert({
 tenant_id: tenantData,
 employee_id: employeeId,
 capability_id: capabilityId,
 valid_until: validUntil || null,
 notes: notes || null,
 status: "ACTIVE",
 });
 if (error) {
 redirect(`/dashboard/hr/hr-plus-capabilities?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-capabilities");
 redirect("/dashboard/hr/hr-plus-capabilities?ok=granted");
}
async function revokeCapabilityGrant(formData: FormData) {
 "use server";
 const grantId = formData.get("_grant_id") as string;
 const reason = formData.get("reason") as string;
 if (!grantId) {
 throw new Error("Missing grant ID");
 }
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 const { error } = await supabase.from("hr_plus_capability_grants").update({
 status: "REVOKED",
 revoked_by: auth?.user?.id,
 revoked_at: new Date().toISOString(),
 revoke_reason: reason || null,
 }).eq("id", grantId);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-capabilities?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-capabilities");
 redirect("/dashboard/hr/hr-plus-capabilities?ok=revoked");
}
async function seedDefaultCapabilities() {
 "use server";
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const defaults = [
 { code: "hr.employees.view", name: "Mitarbeiter ansehen", module: "hr", is_sensitive: false },
 { code: "hr.employees.edit", name: "Mitarbeiter bearbeiten", module: "hr", is_sensitive: false },
 { code: "hr.salaries.view", name: "Gehälter ansehen", module: "hr", is_sensitive: true },
 { code: "planning.approve", name: "Planung genehmigen", module: "planning", is_sensitive: false },
 { code: "planning.edit_all", name: "Alle Planungen bearbeiten", module: "planning", is_sensitive: false },
 { code: "projects.manage", name: "Projekte verwalten", module: "projects", is_sensitive: false },
 { code: "finance.view_reports", name: "Finanzberichte ansehen", module: "finance", is_sensitive: true },
 ];
 for (const cap of defaults) {
 await supabase.from("hr_plus_capability_definitions").upsert({
 tenant_id: tenantData,
 ...cap,
 }, { onConflict: "tenant_id,code" });
 }
 revalidatePath("/dashboard/hr/hr-plus-capabilities");
 redirect("/dashboard/hr/hr-plus-capabilities?ok=seeded");
}
export default async function CapabilitiesPage({
 searchParams,
}: {
 searchParams?: Record<string, string | string[] | undefined>;
}) {
 const sp = (await Promise.resolve(searchParams)) ?? {};
 const ok = typeof sp.ok === "string" ? sp.ok : null;
 const error = typeof sp.error === "string" ? sp.error : null;
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) redirect("/auth/login");
 // Check roles
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", auth.user.id);
 const roleNames = ((roleRes ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, auth.user?.email ?? null)) redirect("/dashboard");
 const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", auth.user.id).maybeSingle();
 const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, (profile as { tenant_id?: string } | null)?.tenant_id));
 // HR+ License Check - Block access if not licensed
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 // Fetch data
 const [grantsRes, capsRes, empsRes] = await Promise.all([
 supabase
 .from("hr_plus_capability_grants")
 .select("*, hr_core_employees(first_name, last_name), capability_definitions(code, name, module)")
 .order("created_at", { ascending: false })
 .limit(100),
 supabase.from("hr_plus_capability_definitions").select("*").eq("is_active", true).order("module").order("name"),
 supabase.from("hr_core_employees").select("id, first_name, last_name").eq("is_active", true).order("last_name"),
 ]);
 const grants = (grantsRes.data ?? []) as unknown as CapabilityGrant[];
 const capabilities = (capsRes.data ?? []) as unknown as CapabilityDefinition[];
 const employees = (empsRes.data ?? []) as unknown as Employee[];
 const activeGrants = grants.filter((g) => g.status === "ACTIVE");
 const expiredGrants = grants.filter((g) => g.status !== "ACTIVE");
 const { t } = await getServerTranslator();
 const hp = (k: string) => t(`dashboard.personnel.hrPlus.capabilities.${k}`);
 return (
 <div className="space-y-6">
 {ok ? (
 <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
 ✓ {ok === "granted" ? hp("successGranted") : ok === "revoked" ? hp("successRevoked") : ok === "seeded" ? hp("successSeeded") : t("common.success")}
 </div>
 ) : null}
 {error ? (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 ✗ {decodeURIComponent(error)}
 </div>
 ) : null}
 <div className="flex items-start justify-between gap-4">
 <div className="flex items-center gap-2">
 <ShellPageTitle title={hp("title")} />
 </div>
  </div>
 <p className="text-sm text-[var(--shell-text-secondary)]">
 {hp("subtitle")}
 </p>
 {/* Seed Button if no capabilities exist */}
 {capabilities.length === 0 ? (
 <div className="rounded-[5px] border bg-[var(--status-warn-bg)] border-[var(--status-warn-border)] p-4">
 <div className="text-sm font-medium mb-2">{hp("noDefinitions")}</div>
 <form action={seedDefaultCapabilities}>
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {hp("seedDefaults")}
 </Button>
 </form>
 </div>
 ) : null}
 {/* New Grant Form */}
 {capabilities.length > 0 ? (
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-sm font-medium mb-3">{hp("newGrant")}</div>
 <form action={createCapabilityGrant} className="grid grid-cols-1 md:grid-cols-4 gap-4">
 <label className="text-sm">
 <div className="mb-1">{hp("employeeLabel")}</div>
 <NativeSelect name="employee_id" required className="w-full">
 <option value="">{t("common.pleaseChoose")}</option>
 {employees.map((e) => (
 <option key={e.id} value={e.id}>{e.last_name}, {e.first_name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{hp("capabilityLabel")}</div>
 <NativeSelect name="capability_id" required className="w-full">
 <option value="">{t("common.pleaseChoose")}</option>
 {capabilities.map((c) => (
 <option key={c.id} value={c.id}>
 [{c.module}] {c.name} {c.is_sensitive ? "⚠️" : ""}
 </option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{hp("validUntil")}</div>
 <DateTimePicker className="w-full rounded-[5px] border px-3 py-2" name="valid_until" />
 <div className="text-xs text-[var(--shell-text-muted)] mt-1">{hp("validUntilHint")}</div>
 </label>
 <label className="text-sm">
 <div className="mb-1">{hp("notes")}</div>
 <Input name="notes" className="w-full" placeholder={`${hp("notesPlaceholder")}`}  />
 </label>
 <div className="md:col-span-4">
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {hp("grantButton")}
 </Button>
 </div>
 </form>
 </div>
 ) : null}
 {/* Active Grants */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
 <div className="border-b px-4 py-3">
 <div className="text-sm font-medium">{hp("activeCount").replace("{count}", String(activeGrants.length))}</div>
 </div>
 <div className="overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-4 py-2 font-medium">{hp("employee")}</th>
 <th className="px-4 py-2 font-medium">{hp("capability")}</th>
 <th className="px-4 py-2 font-medium">{hp("validUntil")}</th>
 <th className="px-4 py-2 font-medium">{hp("status")}</th>
 <th className="px-4 py-2 font-medium">{hp("notes")}</th>
 <th className="px-4 py-2 font-medium"></th>
 </tr>
 </thead>
 <tbody>
 {activeGrants.length === 0 ? (
 <tr className="border-t">
 <td colSpan={6} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
 {hp("noActiveGrants")}
 </td>
 </tr>
 ) : (
 activeGrants.map((g) => {
 const empName = g.employees ? `${g.employees.last_name}, ${g.employees.first_name}` : "—";
 const capName = g.capability_definitions ? `[${g.capability_definitions.module}] ${g.capability_definitions.name}` : "—";
 const validUntil = g.valid_until ? fmt.dateTime(g.valid_until) : hp("validUntilUnlimited");
 const statusColor = STATUS_COLORS[g.status] ?? "bg-[var(--color-neutral-100)]";
 return (
 <tr key={g.id} className="border-t hover:bg-[var(--shell-nav-hover-bg)]">
 <td className="px-4 py-2">{empName}</td>
 <td className="px-4 py-2">{capName}</td>
 <td className="px-4 py-2">{validUntil}</td>
 <td className="px-4 py-2">
 <span className={`rounded px-2 py-0.5 text-xs ${statusColor}`}>{g.status}</span>
 </td>
 <td className="px-4 py-2 text-[var(--shell-text-secondary)]">{g.notes ?? "—"}</td>
 <td className="px-4 py-2">
 <form action={revokeCapabilityGrant}>
 <input type="hidden" name="_grant_id" value={g.id} />
 <button className={buttonClasses({ variant: "destructive", size: "sm", className: "border border-[var(--status-bad-border)] text-[var(--status-bad-fg)] hover:bg-[var(--status-bad-bg)]" })} type="submit" onClick={(e) => {
 if (!confirm(t("dashboard.personnel.hrPlus.capabilities.revokeConfirm"))) {
 e.preventDefault();
 }
 }}
 >
 {hp("revoke")}
 </button>
 </form>
 </td>
 </tr>
 );
 })
 )}
 </tbody>
 </table>
 </div>
 </div>
 {/* Expired/Revoked Grants */}
 {expiredGrants.length > 0 ? (
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
 <div className="border-b px-4 py-3">
 <div className="text-sm font-medium text-[var(--shell-text-secondary)]">{hp("expiredCount").replace("{count}", String(expiredGrants.length))}</div>
 </div>
 <div className="overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-4 py-2 font-medium">{hp("employee")}</th>
 <th className="px-4 py-2 font-medium">{hp("capability")}</th>
 <th className="px-4 py-2 font-medium">{hp("status")}</th>
 <th className="px-4 py-2 font-medium">{hp("created")}</th>
 </tr>
 </thead>
 <tbody>
 {expiredGrants.map((g) => {
 const empName = g.employees ? `${g.employees.last_name}, ${g.employees.first_name}` : "—";
 const capName = g.capability_definitions ? `[${g.capability_definitions.module}] ${g.capability_definitions.name}` : "—";
 const statusColor = STATUS_COLORS[g.status] ?? "bg-[var(--color-neutral-100)]";
 const createdAt = fmt.date(g.created_at);
 return (
 <tr key={g.id} className="border-t">
 <td className="px-4 py-2 text-[var(--shell-text-secondary)]">{empName}</td>
 <td className="px-4 py-2 text-[var(--shell-text-secondary)]">{capName}</td>
 <td className="px-4 py-2">
 <span className={`rounded px-2 py-0.5 text-xs ${statusColor}`}>{g.status}</span>
 </td>
 <td className="px-4 py-2 text-[var(--shell-text-muted)]">{createdAt}</td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 </div>
 ) : null}
 {/* Info Box */}
 <div className="rounded-[5px] border bg-[var(--color-neutral-100)] p-4 text-sm">
 <div className="font-medium mb-2">{hp("aboutTitle")}</div>
 <ul className="text-[var(--shell-text-secondary)] space-y-1">
 <li>{hp("about1")}</li>
 <li>{hp("about2")}</li>
 <li>{hp("about3")}</li>
 <li>{hp("about4")}</li>
 </ul>
 </div>
 </div>
 );
}
