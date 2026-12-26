"use client";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { CardContentSkeleton } from "@/components/ui/loading-skeletons";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { useState, useEffect, useCallback, useMemo } from "react";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useT } from "@/i18n/useT";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_WIDTH_CLASS,
} from "@/lib/ui/list-table-patterns";
type Qualification = {
 id: string;
 acquired_at: string | null;
 expires_at: string | null;
 status: string;
 certificate_number: string | null;
 issuing_authority: string | null;
 training_date: string | null;
 training_location: string | null;
 conducted_by_name: string | null;
 conducted_at: string | null;
 next_due_date: string | null;
 is_safety_relevant: boolean;
 notes: string | null;
 qualification_catalog: {
 code: string;
 name: string;
 category: string;
 validity_months: number | null;
 } | null;
};
export function SelfServiceQualificationsClient({ embedded = false }: { embedded?: boolean }) {
 const t = useT();
 const fmt = useRegionalFormatters();
 const [qualifications, setQualifications] = useState<Qualification[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState("");
 const loadQualifications = useCallback(async () => {
 setLoading(true);
 setError("");
 const supabase = createSupabaseClient();
 // Get current user's employee
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) {
 setError(t("common.notLoggedIn"));
 setLoading(false);
 return;
 }
 const { data: empData, error: empError } = await supabase
 .from("hr_core_employees")
 .select("id")
 .eq("user_id", user.id)
 .single();
 if (empError || !empData) {
 setError(t("selfService.noEmployeeProfile"));
 setLoading(false);
 return;
 }
 // Fetch qualifications
 const { data: quals, error: qualError } = await supabase
 .from("hr_plus_employee_qualifications")
 .select(`
 id,
 acquired_at,
 expires_at,
 status,
 certificate_number,
 issuing_authority,
 training_date,
 training_location,
 conducted_by_name,
 conducted_at,
 next_due_date,
 is_safety_relevant,
 notes,
 qualification_catalog:hr_plus_qualification_catalog (
 code,
 name,
 category,
 validity_months
 )
 `)
 .eq("employee_id", empData.id)
 .order("expires_at", { ascending: true, nullsFirst: false });
 if (qualError) {
 setError(qualError.message);
 setLoading(false);
 return;
 }
 setQualifications((quals ?? []) as unknown as Qualification[]);
 setLoading(false);
 }, [t]);
 useEffect(() => {
 loadQualifications();
 }, [loadQualifications]);
 const getCategoryLabel = (category: string | undefined) => {
 switch (category) {
 case "LICENSE_CHECK": return t("dashboard.personnel.hrPlus.qualifications.categoryLicense");
 case "CERTIFICATE": return t("dashboard.personnel.hrPlus.qualifications.categoryCertificate");
 case "INSTRUCTION": return t("dashboard.personnel.hrPlus.qualifications.categoryInstruction");
 case "Führerschein": return t("dashboard.personnel.hrPlus.qualifications.categoryDrivingLicense");
 case "Schulung": return t("dashboard.personnel.hrPlus.qualifications.categoryTraining");
 default: return category || t("dashboard.personnel.hrPlus.qualifications.categoryOther");
 }
 };
 const getCategoryColor = (category: string | undefined) => {
 switch (category) {
 case "LICENSE_CHECK": return "bg-[var(--theme-tint)] text-[var(--theme-ink)]";
 case "CERTIFICATE": return "bg-[var(--theme-badge-soft-bg)] text-company-primary";
 case "INSTRUCTION": return "ui-status ui-status--ok";
 default: return "bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]";
 }
 };
 const now = useMemo(() => Date.now(), []);
 const getStatusInfo = (q: Qualification) => {
 if (!q.expires_at) {
 return { label: t("selfService.unlimited"), color: "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]" };
 }
 const expires = new Date(q.expires_at);
 const days = Math.ceil((expires.getTime() - now) / (1000 * 60 * 60 * 24));
 if (days < 0) {
 return { label: t("common.expired"), color: "ui-status ui-status--bad", days };
 }
 if (days <= 30) {
 return { label: `${days} ${t("selfService.days")}`, color: "ui-status ui-status--bad", days };
 }
 if (days <= 60) {
 return { label: `${days} ${t("selfService.days")}`, color: "ui-status ui-status--warn", days };
 }
 if (days <= 90) {
 return { label: `${days} ${t("selfService.days")}`, color: "ui-status ui-status--warn", days };
 }
 return { label: t("common.valid"), color: "ui-status ui-status--ok", days };
 };
 const expiring = qualifications.filter(q => {
 if (!q.expires_at) return false;
 const days = Math.ceil((new Date(q.expires_at).getTime() - now) / (1000 * 60 * 60 * 24));
 return days >= 0 && days <= 90;
 });
 const expired = qualifications.filter(q => {
 if (!q.expires_at) return false;
 return new Date(q.expires_at).getTime() < now;
 });
 const valid = qualifications.filter(q => {
 if (!q.expires_at) return true;
 const days = Math.ceil((new Date(q.expires_at).getTime() - now) / (1000 * 60 * 60 * 24));
 return days > 90;
 });
 const [categoryFilter, setCategoryFilter] = useState("");
 const [statusFilter, setStatusFilter] = useState("");
 const allLabel = t("projects.list.statusAll");
 const getStatusBucket = (q: Qualification): "unlimited" | "expired" | "expiring" | "valid" => {
 if (!q.expires_at) return "unlimited";
 const days = Math.ceil((new Date(q.expires_at).getTime() - now) / (1000 * 60 * 60 * 24));
 if (days < 0) return "expired";
 if (days <= 90) return "expiring";
 return "valid";
 };
 const categoryFilterOptions = useMemo(() => {
 const cats = [...new Set(qualifications.map((q) => q.qualification_catalog?.category).filter(Boolean) as string[])].sort();
 return [
 { value: "", label: allLabel },
 ...cats.map((c) => ({ value: c, label: getCategoryLabel(c) })),
 ];
 }, [qualifications, allLabel, t]);
 const statusFilterOptions = useMemo(
 () => [
 { value: "", label: allLabel },
 { value: "valid", label: t("common.valid") },
 { value: "expiring", label: t("common.expiring") },
 { value: "expired", label: t("common.expired") },
 { value: "unlimited", label: t("selfService.unlimited") },
 ],
 [allLabel, t],
 );
 const filteredQualifications = useMemo(
 () =>
 qualifications.filter((q) => {
 if (categoryFilter && q.qualification_catalog?.category !== categoryFilter) return false;
 if (statusFilter && getStatusBucket(q) !== statusFilter) return false;
 return true;
 }),
 [qualifications, categoryFilter, statusFilter, now],
 );
 if (loading) {
 return (
 <div className="space-y-6">
 {!embedded ? <ShellPageTitle title={t("selfService.myQualifications")} /> : null}
 <div className="grid gap-4 md:grid-cols-2">
  <CardContentSkeleton />
  <CardContentSkeleton />
 </div>
 </div>
 );
 }
 if (error) {
 return (
 <div className="space-y-6">
 {!embedded ? <ShellPageTitle title={t("selfService.myQualifications")} /> : null}
 <div className="rounded-lg border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 {t("common.error")}: {error}
 </div>
 </div>
 );
 }
 return (
 <div className={embedded ? "space-y-4" : "space-y-6"}>
 {!embedded ? (
 <ShellPageTitle title={t("selfService.myQualifications")} description={t("selfService.qualificationsSubtitle")} />
 ) : null}
 {/* Alerts */}
 {expiring.length > 0 && (
 <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-3">
 <div className="flex items-center gap-2 text-[var(--status-warn-fg)]">
 <span className="text-xl">⚠️</span>
 <span className="font-medium">
 {t("selfService.qualExpiring90", { count: String(expiring.length) })}
 </span>
 </div>
 </div>
 )}
 {expired.length > 0 && (
 <div className="rounded-lg border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3">
 <div className="flex items-center gap-2 text-[var(--status-bad-fg)]">
 <span className="text-xl">🚫</span>
 <span className="font-medium">
 {t("selfService.qualExpired", { count: String(expired.length) })}
 </span>
 </div>
 </div>
 )}
 {/* Stats */}
 <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.total")}</div>
 <div className="text-3xl font-semibold text-[var(--shell-text-primary)] mt-1">{qualifications.length}</div>
 </div>
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)]">{t("common.valid")}</div>
 <div className="text-3xl font-semibold text-[var(--status-ok-fg)] mt-1">{valid.length}</div>
 </div>
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)]">{t("common.expiring")}</div>
 <div className="text-3xl font-semibold text-[var(--status-warn-fg)] mt-1">{expiring.length}</div>
 </div>
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)]">{t("common.expired")}</div>
 <div className="text-3xl font-semibold text-[var(--status-bad-fg)] mt-1">{expired.length}</div>
 </div>
 </div>
 {/* Qualifications List */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("selfService.allQualifications")}</h2>
 <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
 <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
 <TableRow>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
 <AppTableColumnHeader title={t("selfService.qualifications")} sortable={false} />
 </AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
 <AppTableColumnHeader
 title={t("common.category")}
 sortable={false}
 filterValue={categoryFilter}
 filterOptions={categoryFilterOptions}
 onFilterChange={setCategoryFilter}
 filterActive={Boolean(categoryFilter)}
 />
 </AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
 <AppTableColumnHeader title={t("qualifications.acquiredAt")} sortable={false} />
 </AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
 <AppTableColumnHeader title={t("selfService.validUntil")} sortable={false} />
 </AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
 <AppTableColumnHeader
 title={t("common.status")}
 sortable={false}
 filterValue={statusFilter}
 filterOptions={statusFilterOptions}
 onFilterChange={setStatusFilter}
 filterActive={Boolean(statusFilter)}
 />
 </AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
 <AppTableColumnHeader title={t("qualifications.issuingAuthority")} sortable={false} />
 </AppTableHead>
 </TableRow>
 </AppTableHeader>
 <TableBody>
 {filteredQualifications.length === 0 ? (
 <AppTableEmptyRow colSpan={6}>{t("selfService.noQualifications")}</AppTableEmptyRow>
 ) : (
 filteredQualifications.map((q) => {
 const status = getStatusInfo(q);
 return (
 <TableRow key={q.id}>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>
 <div className="flex items-center gap-2">
 {q.is_safety_relevant && (
 <span title={t("qualifications.safetyRelevant")} className="text-[var(--status-bad)]">⚠️</span>
 )}
 <span className="font-medium">{q.qualification_catalog?.name || "—"}</span>
 </div>
 {q.certificate_number && (
 <div className="text-xs text-[var(--shell-text-muted)]">
 {t("qualifications.certificateNumber")}: {q.certificate_number}
 </div>
 )}
 </AppTableCell>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>
 <span className={`inline-block rounded px-2 py-0.5 text-xs ${getCategoryColor(q.qualification_catalog?.category)}`}>
 {getCategoryLabel(q.qualification_catalog?.category)}
 </span>
 </AppTableCell>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>
 {q.acquired_at ? fmt.date(q.acquired_at) : "—"}
 </AppTableCell>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>
 {q.expires_at ? fmt.date(q.expires_at) : t("selfService.unlimited")}
 </AppTableCell>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>
 <span className={`inline-block rounded px-2 py-0.5 text-xs ${status.color}`}>
 {status.label}
 </span>
 </AppTableCell>
 <AppTableCell className="text-sm text-[var(--shell-text-secondary)]">
 {q.conducted_by_name || q.issuing_authority || "—"}
 {q.conducted_at && (
 <div className="text-xs text-[var(--shell-text-muted)]">am {fmt.date(q.conducted_at)}</div>
 )}
 </AppTableCell>
 </TableRow>
 );
 })
 )}
 </TableBody>
 </AppTable>
 </div>
 {/* Info Box */}
 <div className="ui-surface-brand-tint border border-[var(--theme-card-accent-border)] rounded-lg px-4 py-3">
 <p className="text-sm text-company-primary">
 {t("selfService.qualHint")}
 </p>
 </div>
 </div>
 );
}

export default function SelfServiceQualificationsPage() {
 return <SelfServiceQualificationsClient />;
}
