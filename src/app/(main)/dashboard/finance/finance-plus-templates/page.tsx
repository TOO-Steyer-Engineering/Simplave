import Link from "next/link";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasFinancePlus } from "@/lib/finance-plus";
import { getServerTranslator } from "@/i18n/server";
import { LOCALE_LABEL_KEYS } from "@/i18n/localeLabels";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
type RoleJoinRow = { roles: { name: string }[] | null };
type TemplateRow = {
 id: string;
 type: string;
 language_code: string;
 subject_template: string;
 is_default: boolean;
 created_at: string;
};
export default async function TemplatesPage({
 searchParams,
}: {
 searchParams: Promise<{ ok?: string; error?: string }>;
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
 const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
 const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, profile?.tenant_id));
 // Finance+ check
 await requireAddonAccess("finance_plus");
 const financePlusEnabled = await hasFinancePlus();
 const { data } = await supabase
 .schema("finance_plus")
 .from("email_templates")
 .select("id, type, language_code, subject_template, is_default, created_at")
 .order("type", { ascending: true })
 .order("language_code", { ascending: true });
 const templates = (data ?? []) as unknown as TemplateRow[];
 const typeLabels: Record<string, string> = {
 offer: t("finance.offers"),
 invoice: t("nav.invoices"),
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
{t("financeTemplates.title")}
 <span className="ml-2 rounded bg-[var(--status-ok-bg)] px-2 py-0.5 text-sm text-[var(--status-ok-fg)]">{t("finance.plus")}</span>
</> } description={t("financeTemplates.subtitle")} />
 <Link href="/dashboard/finance/finance-plus-templates/new" className={buttonClasses({ variant: "default", size: "sm" })}>
 + {t("financeTemplates.newTemplate")}
 </Link>
 </div>
 {/* Table */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="border-b bg-[var(--color-neutral-100)] text-left text-xs font-medium text-[var(--shell-text-secondary)]">
 <tr>
 <th className="px-4 py-3">{t("common.type")}</th>
 <th className="px-4 py-3">{t("finance.language")}</th>
 <th className="px-4 py-3">{t("financeTemplates.subjectTemplate")}</th>
 <th className="px-4 py-3">{t("financeTax.standard")}</th>
 <th className="px-4 py-3">{t("common.created")}</th>
 <th className="px-4 py-3">{t("common.actions")}</th>
 </tr>
 </thead>
 <tbody className="divide-y">
 {templates.length === 0 && (
 <tr>
 <td colSpan={6} className="px-4 py-8 text-center text-[var(--shell-text-muted)]">
 {t("common.noData")}
 </td>
 </tr>
 )}
 {templates.map((tpl) => (
 <tr key={tpl.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
 <td className="px-4 py-3">
 <span className="inline-block rounded bg-[color-mix(in_srgb,var(--theme-brand-secondary)_24%,var(--shell-muted-bg))] px-2 py-0.5 text-xs font-medium text-company-primary">
 {typeLabels[tpl.type] ?? tpl.type}
 </span>
 </td>
 <td className="px-4 py-3 text-xs">{LOCALE_LABEL_KEYS[tpl.language_code] ? t(LOCALE_LABEL_KEYS[tpl.language_code]) : tpl.language_code}</td>
 <td className="px-4 py-3 text-[var(--shell-text-secondary)] max-w-xs truncate">{tpl.subject_template}</td>
 <td className="px-4 py-3">
 {tpl.is_default ? (
 <span className="rounded bg-[var(--theme-badge-soft-bg)] px-2 py-0.5 text-xs text-company-primary">{t("financeTax.standard")}</span>
 ) : (
 <span className="text-xs text-[var(--shell-text-muted)]">—</span>
 )}
 </td>
 <td className="px-4 py-3 text-[var(--shell-text-muted)] text-xs">
 {fmt.date(tpl.created_at)}
 </td>
 <td className="px-4 py-3">
 <Link href={`/dashboard/finance/finance-plus-templates/${tpl.id}`} className="text-sm ui-link">
 {t("common.edit")}
 </Link>
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 <div className="text-xs text-[var(--shell-text-muted)]">{templates.length} {t("financeTemplates.title")}</div>
 </div>
 );
}
