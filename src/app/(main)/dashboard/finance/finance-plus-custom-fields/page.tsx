import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasFinancePlus } from "@/lib/finance-plus";
import { getServerTranslator } from "@/i18n/server";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { NativeSelect } from "@/components/ui/native-select";
type RoleJoinRow = { roles: { name: string }[] | null };
type CustomFieldRow = {
 id: string;
 module: string;
 field_key: string;
 field_type: string;
 label: string;
 is_required: boolean;
 is_active: boolean;
 visibility_roles: string[] | null;
 created_at: string;
};
export default async function CustomFieldsPage({
 searchParams,
}: {
 searchParams: Promise<{ module?: string; ok?: string; error?: string }>;
}) {
 const params = await searchParams;
 const supabase = await createClient();
 const { t } = await getServerTranslator();
 const {
 data: { user },
 error: userErr,
 } = await supabase.auth.getUser();
 if (userErr || !user) redirect("/auth");
 // Role check
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess =
 roleNames.includes("admin") ||
 roleNames.includes("gf") ||
 roleNames.includes("office") ||
 roleNames.includes("finance");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) redirect("/dashboard");
 // Finance+ check
 await requireAddonAccess("finance_plus");
 const financePlusEnabled = await hasFinancePlus();
 let query = supabase
 .schema("finance_plus")
 .from("custom_fields")
 .select("id, module, field_key, field_type, label, is_required, is_active, visibility_roles, created_at")
 .order("module", { ascending: true })
 .order("label", { ascending: true });
 if (params.module && ["customers", "offers", "invoices"].includes(params.module)) {
 query = query.eq("module", params.module);
 }
 const { data } = await query;
 const fields = (data ?? []) as unknown as CustomFieldRow[];
 const moduleLabels: Record<string, string> = {
 customers: t("nav.customers"),
 offers: t("finance.offers"),
 invoices: t("nav.invoices"),
 };
 const typeLabels: Record<string, string> = {
 text: t("financeCustomFields.types.text"),
 number: t("financeCustomFields.types.number"),
 date: t("financeCustomFields.types.date"),
 boolean: t("financeCustomFields.types.boolean"),
 select: t("financeCustomFields.types.select"),
 multiselect: t("financeCustomFields.types.multiselect"),
 };
 return (
 <div className="space-y-4">
 {params.ok && (
 <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
 {params.ok}
 </div>
 )}
 <div className="flex items-start justify-between gap-3">
 <ShellPageTitle title={
 <>
{t("financeCustomFields.title")}
 <span className="ml-2 rounded bg-[var(--status-ok-bg)] px-2 py-0.5 text-sm text-[var(--status-ok-fg)]">{t("finance.plus")}</span>
</> } description={t("financeCustomFields.subtitle")} />
 <Link href="/dashboard/finance/finance-plus-custom-fields/new" className={buttonClasses({ variant: "default", size: "sm" })}>
 + {t("financeCustomFields.newField")}
 </Link>
 </div>
 {/* Filter */}
 <form className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-3" method="get">
 <div className="grid gap-3 md:grid-cols-3">
 <div>
 <label className="block text-xs font-medium text-[var(--shell-text-primary)]">{t("common.category")}</label>
 <NativeSelect
 name="module"
 defaultValue={params.module ?? ""}
 className="mt-1 w-full text-[var(--shell-text-primary)]"
 >
 <option value="">{t("common.all")}</option>
 {Object.entries(moduleLabels).map(([k, v]) => (
 <option key={k} value={k}>{v}</option>
 ))}
 </NativeSelect>
 </div>
 <div className="flex items-end gap-2">
 <Button className={buttonClasses({ variant: "outline", size: "sm" })} type="submit">
 {t("common.apply")}
 </Button>
 <Link href="/dashboard/finance/finance-plus-custom-fields" className={buttonClasses({ variant: "outline", size: "sm" })}>
 {t("common.reset")}
 </Link>
 </div>
 </div>
 </form>
 {/* Table */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="border-b bg-[var(--color-neutral-100)] text-left text-xs font-medium text-[var(--shell-text-secondary)]">
 <tr>
 <th className="px-4 py-3">{t("common.category")}</th>
 <th className="px-4 py-3">{t("financeCustomFields.label")}</th>
 <th className="px-4 py-3">{t("financeCustomFields.fieldKey")}</th>
 <th className="px-4 py-3">{t("financeCustomFields.fieldType")}</th>
 <th className="px-4 py-3">{t("common.requiredField")}</th>
 <th className="px-4 py-3">{t("common.active")}</th>
 <th className="px-4 py-3">{t("financeCustomFields.visibility")}</th>
 <th className="px-4 py-3">{t("common.actions")}</th>
 </tr>
 </thead>
 <tbody className="divide-y">
 {fields.length === 0 && (
 <tr>
 <td colSpan={8} className="px-4 py-8 text-center text-[var(--shell-text-muted)]">
 {t("common.noData")}
 </td>
 </tr>
 )}
 {fields.map((f) => (
 <tr key={f.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
 <td className="px-4 py-3">
 <span className="inline-block rounded bg-[color-mix(in_srgb,var(--theme-brand-secondary)_24%,var(--shell-muted-bg))] px-2 py-0.5 text-xs font-medium text-company-primary">
 {moduleLabels[f.module] ?? f.module}
 </span>
 </td>
 <td className="px-4 py-3 font-medium">{f.label}</td>
 <td className="px-4 py-3 font-mono text-xs text-[var(--shell-text-secondary)]">{f.field_key}</td>
 <td className="px-4 py-3 text-xs">{typeLabels[f.field_type] ?? f.field_type}</td>
 <td className="px-4 py-3">
 {f.is_required ? (
 <span className="ui-status ui-status--warn">{t("common.yes")}</span>
 ) : (
 <span className="text-xs text-[var(--shell-text-muted)]">{t("common.no")}</span>
 )}
 </td>
 <td className="px-4 py-3">
 {f.is_active ? (
 <span className="ui-status ui-status--ok">{t("common.yes")}</span>
 ) : (
 <span className="ui-status ui-status--neutral">{t("common.no")}</span>
 )}
 </td>
 <td className="px-4 py-3 text-xs text-[var(--shell-text-muted)]">
 {f.visibility_roles ? (f.visibility_roles as string[]).join(", ") : t("common.all")}
 </td>
 <td className="px-4 py-3">
 <Link href={`/dashboard/finance/finance-plus-custom-fields/${f.id}`} className="text-sm ui-link">
 {t("common.edit")}
 </Link>
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 <div className="text-xs text-[var(--shell-text-muted)]">{fields.length} {t("financeCustomFields.title")}</div>
 </div>
 );
}
