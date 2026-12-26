import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { getServerTranslator } from "@/i18n/server";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { NativeSelect } from "@/components/ui/native-select";
import {
  createClient as createSupabaseClient,
  createServiceRoleClient,
} from "@/lib/database/server";
import { Input } from "@/components/ui/input";
type Role = { id: string; name: string };
type AnyRecord = { [key: string]: unknown };
function isRecord(x: unknown): x is AnyRecord {
 return typeof x === "object" && x !== null && !Array.isArray(x);
}
function getDisplayNameFromUserMetadata(meta: unknown): string | null {
 if (!meta || typeof meta !== "object" || Array.isArray(meta)) return null;
 if (!("display_name" in meta)) return null;
 const v = (meta as { display_name?: string }).display_name;
 if (typeof v !== "string") return null;
 const t = v.trim();
 return t ? t : null;
}
type MyRoleRow = {
 roles: { name: string | null } | Array<{ name: string | null }> | null;
};
async function findAuthUserByEmail(service: Awaited<ReturnType<typeof createServiceRoleClient>>, email: string) {
 const target = email.trim().toLowerCase();
 if (!target) return { user: null, error: new Error("Missing email") };
 // listUsers only supports pagination (PageParams). We'll page until we find the email.
 const perPage = 200;
 const maxPages = 50; // safety
 for (let page = 1; page <= maxPages; page++) {
 const { data, error } = await service.auth.admin.listUsers({ page, perPage });
 if (error) return { user: null, error };
 const users = data?.users ?? [];
 const found = users.find((u) => (u.email ?? "").toLowerCase() === target);
 if (found) return { user: found, error: null };
 // no more pages
 if (users.length < perPage) break;
 }
 return { user: null, error: new Error("Auth user not found for email") };
}
export default async function RoleAssignPage({
 searchParams,
}: {
 searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
 const sp = await searchParams;
 const errorParam = typeof sp.error === "string" ? sp.error : undefined;
 const okParam = typeof sp.ok === "string" ? sp.ok : undefined;
 const supabase = await createSupabaseClient();
 const { data: userData } = await supabase.auth.getUser();
 const user = userData.user;
 if (!user) redirect("/auth");
 // tenant_id
 const { data: meProfile, error: meProfErr } = await supabase
 .from("profiles")
 .select("tenant_id")
 .eq("id", user.id)
 .maybeSingle();
 if (meProfErr) throw new Error(meProfErr.message);
 const tenantId = meProfile?.tenant_id;
 if (!tenantId) redirect("/dashboard");
 // isAdmin?
 const { data: myRoles } = await supabase
 .from("user_roles")
 .select("roles(name)")
 .eq("tenant_id", tenantId)
 .eq("user_id", user.id);
 const roleRows = (myRoles ?? []) as MyRoleRow[];
 const isAdmin = roleRows.some((r) => {
 const roles = r.roles;
 if (Array.isArray(roles)) return roles.some((x) => x.name === "admin");
 return roles?.name === "admin";
 });
 const { t } = await getServerTranslator();
 if (!isAdmin) {
 return (
 <div className="rounded-[5px] border bg-[var(--shell-card-bg)] p-4">
 <ShellPageTitle title={t("dashboard.personnel.hrLegacy.roleAssign.title")} />
 <p className="mt-2 text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrLegacy.roleAssign.noAccess")}</p>
 </div>
 );
 }
 // Load roles (tenant-scoped)
 const { data: roles, error: rolesErr } = await supabase
 .from("roles")
 .select("id,name")
 .eq("tenant_id", tenantId)
 .in("name", ["admin", "hr"])
 .order("name");
 if (rolesErr) throw new Error(rolesErr.message);
 const rolesList = (roles ?? []) as Role[];
 async function assignRole(formData: FormData) {
 "use server";
 // dev-only
 if (process.env.NODE_ENV !== "development") {
 redirect("/dashboard/hr/role-assign?error=disabled_outside_dev");
 }
 const email = String(formData.get("email") || "").trim();
 const roleName = String(formData.get("role") || "").trim();
 if (!email || !roleName) redirect("/dashboard/hr/role-assign?error=missing_fields");
 const service = await createServiceRoleClient();
 const { user: targetUser, error: findErr } = await findAuthUserByEmail(service, email);
 if (findErr || !targetUser) {
 redirect(`/dashboard/hr/role-assign?error=user_not_found`);
 }
 // Ensure profile exists for THIS tenant (service role bypasses RLS)
 const { error: upsertProfErr } = await service.from("profiles").upsert(
 {
 id: targetUser.id,
 tenant_id: tenantId,
 email: targetUser.email,
 display_name: (getDisplayNameFromUserMetadata(targetUser.user_metadata) ?? targetUser.email),
 },
 { onConflict: "id" }
 );
 if (upsertProfErr) {
 redirect(`/dashboard/hr/role-assign?error=${encodeURIComponent(upsertProfErr.message)}`);
 }
 // Find role id in this tenant
 const { data: roleRow, error: roleErr } = await service
 .from("roles")
 .select("id")
 .eq("tenant_id", tenantId)
 .eq("name", roleName)
 .maybeSingle();
 if (roleErr) redirect(`/dashboard/hr/role-assign?error=${encodeURIComponent(roleErr.message)}`);
 if (!roleRow) redirect(`/dashboard/hr/role-assign?error=role_not_found`);
 // Idempotent assign (insert-if-not-exists)
 const { data: existing } = await service
 .from("user_roles")
 .select("id")
 .eq("tenant_id", tenantId)
 .eq("user_id", targetUser.id)
 .eq("role_id", roleRow.id)
 .maybeSingle();
 if (!existing) {
 const { error: insErr } = await service.from("user_roles").insert({
 tenant_id: tenantId,
 user_id: targetUser.id,
 role_id: roleRow.id,
 });
 if (insErr) redirect(`/dashboard/hr/role-assign?error=${encodeURIComponent(insErr.message)}`);
 }
 redirect(`/dashboard/hr/role-assign?ok=role_assigned`);
 }
 async function removeRole(formData: FormData) {
 "use server";
 if (process.env.NODE_ENV !== "development") {
 redirect("/dashboard/hr/role-assign?error=disabled_outside_dev");
 }
 const email = String(formData.get("email") || "").trim();
 const roleName = String(formData.get("role") || "").trim();
 if (!email || !roleName) redirect("/dashboard/hr/role-assign?error=missing_fields");
 const service = await createServiceRoleClient();
 const { user: targetUser, error: findErr } = await findAuthUserByEmail(service, email);
 if (findErr || !targetUser) {
 redirect(`/dashboard/hr/role-assign?error=user_not_found`);
 }
 const { data: roleRow, error: roleErr } = await service
 .from("roles")
 .select("id")
 .eq("tenant_id", tenantId)
 .eq("name", roleName)
 .maybeSingle();
 if (roleErr) redirect(`/dashboard/hr/role-assign?error=${encodeURIComponent(roleErr.message)}`);
 if (!roleRow) redirect(`/dashboard/hr/role-assign?error=role_not_found`);
 const { error: delErr } = await service
 .from("user_roles")
 .delete()
 .eq("tenant_id", tenantId)
 .eq("user_id", targetUser.id)
 .eq("role_id", roleRow.id);
 if (delErr) redirect(`/dashboard/hr/role-assign?error=${encodeURIComponent(delErr.message)}`);
 redirect(`/dashboard/hr/role-assign?ok=role_removed`);
 }
 return (
 <div className="space-y-6">
 <div>
 <ShellPageTitle title={t("dashboard.personnel.hrLegacy.roleAssign.title")} />
 <p className="text-sm text-[var(--shell-text-secondary)]">
 {t("dashboard.personnel.hrLegacy.roleAssign.devToolSubtitle")}
 </p>
 </div>
 {errorParam ? (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-3 text-sm text-[var(--status-bad-fg)]">
 {t("dashboard.personnel.hrLegacy.roleAssign.errorLabel")}: {["user_not_found","role_not_found","disabled_outside_dev","missing_fields"].includes(errorParam) ? t(`dashboard.personnel.hrLegacy.roleAssign.errors.${errorParam}`) : decodeURIComponent(errorParam)}
 </div>
 ) : null}
 {okParam ? (
 <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] p-3 text-sm text-[var(--status-ok-fg)]">
 {t("dashboard.personnel.hrLegacy.roleAssign.okLabel")}: {["role_assigned","role_removed"].includes(okParam) ? t(`dashboard.personnel.hrLegacy.roleAssign.errors.${okParam}`) : decodeURIComponent(okParam)}
 </div>
 ) : null}
 <section className="rounded-[5px] border bg-[var(--shell-card-bg)] p-4 space-y-4">
 <h2 className="text-lg font-medium">{t("dashboard.personnel.hrLegacy.roleAssign.assign.title")}</h2>
 <form action={assignRole} className="grid grid-cols-1 gap-3 lg:grid-cols-6">
 <div className="lg:col-span-3">
 <label className="text-xs text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrLegacy.roleAssign.assign.authEmailLabel")}</label>
 <Input
 name="email"
 type="email" className="mt-1 w-full"
 placeholder={t("dashboard.personnel.hrLegacy.roleAssign.assign.authEmailPlaceholder")}
 required
  />
 </div>
 <div className="lg:col-span-2">
 <label className="text-xs text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrLegacy.roleAssign.assign.roleLabel")}</label>
 <NativeSelect name="role" className="mt-1 w-full" required>
 <option value="">—</option>
 {rolesList.map((r) => (
 <option key={r.id} value={r.name}>
 {r.name}
 </option>
 ))}
 </NativeSelect>
 </div>
 <div className="lg:col-span-1 flex items-end">
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("dashboard.personnel.hrLegacy.roleAssign.assign.submit")}
 </Button>
 </div>
 </form>
 </section>
 <section className="rounded-[5px] border bg-[var(--shell-card-bg)] p-4 space-y-4">
 <h2 className="text-lg font-medium">{t("dashboard.personnel.hrLegacy.roleAssign.remove.title")}</h2>
 <form action={removeRole} className="grid grid-cols-1 gap-3 lg:grid-cols-6">
 <div className="lg:col-span-3">
 <label className="text-xs text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrLegacy.roleAssign.remove.authEmailLabel")}</label>
 <Input
 name="email"
 type="email" className="mt-1 w-full"
 placeholder={t("dashboard.personnel.hrLegacy.roleAssign.remove.authEmailPlaceholder")}
 required
  />
 </div>
 <div className="lg:col-span-2">
 <label className="text-xs text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrLegacy.roleAssign.remove.roleLabel")}</label>
 <NativeSelect name="role" className="mt-1 w-full" required>
 <option value="">—</option>
 {rolesList.map((r) => (
 <option key={r.id} value={r.name}>
 {r.name}
 </option>
 ))}
 </NativeSelect>
 </div>
 <div className="lg:col-span-1 flex items-end">
 <button className="w-full rounded-[5px] border px-4 py-2 text-sm font-medium" type="submit">
 {t("dashboard.personnel.hrLegacy.roleAssign.remove.submit")}
 </button>
 </div>
 </form>
 </section>
 <div className="text-xs text-[var(--shell-text-muted)]">
 {t("dashboard.personnel.hrLegacy.roleAssign.devOnlyHint")}
 </div>
 </div>
 );
}
