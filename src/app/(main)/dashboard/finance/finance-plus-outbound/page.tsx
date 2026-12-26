import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasFinancePlus } from "@/lib/finance-plus";
import { getServerTranslator } from "@/i18n/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
export default async function OutboundMessagesPage() {
 const supabase = await createClient();
 const { t } = await getServerTranslator();
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const { data: authUser } = await supabase.auth.getUser();
  const { data: profile } = authUser?.user
    ? await supabase.from("profiles").select("tenant_id").eq("id", authUser.user.id).maybeSingle()
    : { data: null };
  const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, profile?.tenant_id));
  await requireAddonAccess("finance_plus");
  const financePlusEnabled = await hasFinancePlus();
 // Fetch outbound messages
 const { data, error } = await supabase
 .schema("finance_plus")
 .from("outbound_messages")
 .select("id, entity_type, entity_id, channel, subject, status, sent_at, created_at")
 .order("created_at", { ascending: false })
 .limit(100);
 const messages = data ?? [];
 const statusLabels: Record<string, string> = {
 draft: t("financeOutbound.status.draft"),
 queued: t("financeOutbound.status.queued"),
 sent: t("financeOutbound.status.sent"),
 failed: t("financeOutbound.status.failed"),
 };
 const statusColors: Record<string, string> = {
 draft: "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]",
 queued: "ui-status ui-status--warn",
 sent: "ui-status ui-status--ok",
 failed: "ui-status ui-status--bad",
 };
 return (
 <div className="space-y-4">
 <div className="flex items-start justify-between gap-3">
 <ShellPageTitle title={t("financeOutbound.title")} description={t("financeOutbound.subtitle")} />
  </div>
 {error && (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 {t("financeOutbound.loadError")}: {error.message}
 </div>
 )}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="border-b ui-thead text-left text-xs font-medium">
 <tr>
 <th className="px-4 py-3">{t("common.type")}</th>
 <th className="px-4 py-3">{t("financeOutbound.subject")}</th>
 <th className="px-4 py-3">{t("financeOutbound.channel")}</th>
 <th className="px-4 py-3">{t("common.status")}</th>
 <th className="px-4 py-3">{t("financeOutbound.sentAt")}</th>
 <th className="px-4 py-3">{t("common.created")}</th>
 </tr>
 </thead>
 <tbody className="divide-y">
 {messages.length === 0 && (
 <tr>
 <td colSpan={6} className="px-4 py-8 text-center text-[var(--shell-text-muted)]">
 {t("financeOutbound.noMessages")}
 </td>
 </tr>
 )}
 {messages.map((m) => (
 <tr key={m.id} className="ui-row-hover">
 <td className="px-4 py-3">
 <span className="inline-block rounded ui-surface-brand-tint px-2 py-0.5 text-xs font-medium text-company-primary">
 {m.entity_type === "offer" ? t("nav.offers") : m.entity_type === "invoice" ? t("nav.invoices") : m.entity_type}
 </span>
 </td>
 <td className="px-4 py-3">{m.subject || "—"}</td>
 <td className="px-4 py-3 text-xs">{m.channel}</td>
 <td className="px-4 py-3">
 <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${statusColors[m.status] ?? "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]"}`}>
 {statusLabels[m.status] ?? m.status}
 </span>
 </td>
 <td className="px-4 py-3 text-[var(--shell-text-muted)] text-xs">
 {m.sent_at ? fmt.dateTime(m.sent_at) : "—"}
 </td>
 <td className="px-4 py-3 text-[var(--shell-text-muted)] text-xs">
 {fmt.dateTime(m.created_at)}
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 <div className="text-xs text-[var(--shell-text-muted)]">{messages.length} {t("financeOutbound.title")}</div>
 </div>
 );
}
