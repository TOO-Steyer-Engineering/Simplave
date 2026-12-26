import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import { getServerTranslator } from "@/i18n/server";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
type CandidateRow = {
 id: string;
 first_name: string;
 last_name: string;
 email: string | null;
 position_applied: string | null;
 current_stage: string;
 status: string;
 created_at: string;
 rating: number | null;
 source: string | null;
 salary_expectation: number | null;
 available_from: string | null;
 tags: string[] | null;
 departments: { name: string } | null;
};
type RoleJoinRow = { roles: { name: string }[] | null };
const STATUS_COLORS: Record<string, string> = {
 ACTIVE: "bg-[var(--theme-badge-soft-bg)] text-company-primary",
 HIRED: "ui-status ui-status--ok",
 REJECTED: "ui-status ui-status--bad",
 WITHDRAWN: "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]",
};
const STAGE_ORDER = ["APPLIED", "SCREENING", "INTERVIEW", "ASSESSMENT", "OFFER", "HIRED"];
function StarRating({ value }: { value: number | null }) {
 if (!value) return <span className="text-[var(--shell-text-muted)] text-xs">—</span>;
 return (
 <span className="text-[var(--status-warn)] text-sm">
 {"★".repeat(value)}{"☆".repeat(5 - value)}
 </span>
 );
}
export default async function RecruitingPage({
 searchParams,
}: {
 searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
 const params = await searchParams;
 const { t } = await getServerTranslator();
 const q = typeof params.q === "string" ? params.q.trim() : "";
 const filterStatus = typeof params.status === "string" ? params.status : "";
 const filterStage = typeof params.stage === "string" ? params.stage : "";
 const filterSource = typeof params.source === "string" ? params.source : "";
 const viewMode = typeof params.view === "string" ? params.view : "table";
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
 // HR+ License Check
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 // Build query
 let query = supabase
 .from("hr_plus_candidates")
 .select("id, first_name, last_name, email, position_applied, current_stage, status, created_at, rating, source, salary_expectation, available_from, tags, departments(name)")
 .order("created_at", { ascending: false })
 .limit(500);
 if (filterStatus) {
 query = query.eq("status", filterStatus);
 }
 if (filterStage) {
 query = query.eq("current_stage", filterStage);
 }
 if (filterSource) {
 query = query.eq("source", filterSource);
 }
 const { data: candidates } = await query;
 let rows = (candidates ?? []) as unknown as CandidateRow[];
 // Client-side text search
 if (q) {
 const lower = q.toLowerCase();
 rows = rows.filter((c) => {
 const searchable = [
 c.first_name, c.last_name, c.email, c.position_applied,
 ...(c.tags ?? []),
 ].filter(Boolean).join(" ").toLowerCase();
 return searchable.includes(lower);
 });
 }
 // Stats
 const allRows = (candidates ?? []) as unknown as CandidateRow[];
 const activeCount = allRows.filter((c) => c.status === "ACTIVE").length;
 const hiredCount = allRows.filter((c) => c.status === "HIRED").length;
 const rejectedCount = allRows.filter((c) => c.status === "REJECTED").length;
 // Pipeline stats
 const pipelineCounts: Record<string, number> = {};
 for (const stage of STAGE_ORDER) pipelineCounts[stage] = 0;
 for (const c of allRows.filter((c) => c.status === "ACTIVE")) {
 pipelineCounts[c.current_stage] = (pipelineCounts[c.current_stage] || 0) + 1;
 }
 return (
 <div className="space-y-6">
 <div className="flex items-start justify-between gap-4">
 <div>
 <div className="flex items-center gap-2">
 <ShellPageTitle title={t("recruiting.title")} />
 </div>
 <p className="text-sm text-[var(--shell-text-secondary)]">{t("recruiting.subtitle")}</p>
 </div>
 <div className="flex gap-2">
  <Link href="/dashboard/hr/hr-plus-recruiting/new" className={buttonClasses({ variant: "default", size: "sm" })}>
 + {t("recruiting.newCandidate")}
 </Link>
 </div>
 </div>
 {/* Stats */}
 <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-2xl font-semibold">{allRows.length}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.recruiting.total")}</div>
 </div>
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-2xl font-semibold text-company-primary">{activeCount}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.recruiting.activeCandidates")}</div>
 </div>
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-2xl font-semibold text-[var(--status-ok-fg)]">{hiredCount}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.recruiting.hired")}</div>
 </div>
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-2xl font-semibold text-[var(--status-bad-fg)]">{rejectedCount}</div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.recruiting.rejected")}</div>
 </div>
 </div>
 {/* Pipeline Overview */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-sm font-medium mb-3">{t("dashboard.personnel.hrPlus.recruiting.pipeline")}</div>
 <div className="grid grid-cols-3 md:grid-cols-6 gap-1">
 {STAGE_ORDER.map((stage) => {
 const count = pipelineCounts[stage] || 0;
 const label = t(`recruiting.stages.${stage}`) || stage;
 return (
 <div key={stage} className="flex-1 text-center">
 <div className="rounded-t ui-surface-brand-tint border border-b-0 border-[var(--theme-card-accent-border)] px-2 py-3">
 <div className="text-lg font-bold text-company-primary">{count}</div>
 </div>
 <div className="rounded-b bg-company-primary text-white text-xs py-1 font-medium">{label}</div>
 </div>
 );
 })}
 </div>
 </div>
 {/* Search & Filters */}
 <form className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-3" method="get">
 <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
 <div className="lg:col-span-2">
 <label className="block text-xs font-medium text-[var(--shell-text-primary)]">{t("common.search")}</label>
 <Input
 name="q"
 defaultValue={q} className="mt-1 w-full text-sm"
 placeholder={t("dashboard.personnel.hrPlus.recruiting.searchPlaceholder")}
  />
 </div>
 <div>
 <label className="block text-xs font-medium text-[var(--shell-text-primary)]">{t("common.status")}</label>
 <NativeSelect name="status" defaultValue={filterStatus} className="mt-1 w-full">
 <option value="">{t("dashboard.personnel.hrPlus.recruiting.all")}</option>
 {["ACTIVE", "HIRED", "REJECTED", "WITHDRAWN"].map((k) => (
 <option key={k} value={k}>{t(`recruiting.status.${k}`)}</option>
 ))}
 </NativeSelect>
 </div>
 <div>
 <label className="block text-xs font-medium text-[var(--shell-text-primary)]">{t("dashboard.personnel.hrPlus.recruiting.stage")}</label>
 <NativeSelect name="stage" defaultValue={filterStage} className="mt-1 w-full">
 <option value="">{t("dashboard.personnel.hrPlus.recruiting.all")}</option>
 {STAGE_ORDER.map((s) => (
 <option key={s} value={s}>{t(`recruiting.stages.${s}`) || s}</option>
 ))}
 </NativeSelect>
 </div>
 <div>
 <label className="block text-xs font-medium text-[var(--shell-text-primary)]">{t("dashboard.personnel.hrPlus.recruiting.source")}</label>
 <NativeSelect name="source" defaultValue={filterSource} className="mt-1 w-full">
 <option value="">{t("dashboard.personnel.hrPlus.recruiting.all")}</option>
 {["WEBSITE", "LINKEDIN", "REFERRAL", "AGENCY", "INDEED", "XING", "OTHER"].map((k) => (
 <option key={k} value={k}>{t(`recruiting.source.${k}`)}</option>
 ))}
 </NativeSelect>
 </div>
 </div>
 <div className="mt-3 flex gap-2">
 <Button className={buttonClasses({ variant: "outline", size: "sm" })} type="submit">
 {t("dashboard.personnel.hrPlus.recruiting.filter")}
 </Button>
 <Link href="/dashboard/hr/hr-plus-recruiting" className={buttonClasses({ variant: "outline", size: "sm" })}>
 {t("dashboard.personnel.hrPlus.recruiting.reset")}
 </Link>
 <input type="hidden" name="view" value={viewMode} />
 </div>
 </form>
 {/* View Toggle */}
 <div className="flex gap-2">
 <Link
 href={`/dashboard/hr/hr-plus-recruiting?view=table${q ? `&q=${q}` : ""}${filterStatus ? `&status=${filterStatus}` : ""}${filterStage ? `&stage=${filterStage}` : ""}${filterSource ? `&source=${filterSource}` : ""}`}
 className={`rounded-[5px] border px-3 py-1.5 text-xs font-medium ${viewMode === "table" ? "bg-company-primary text-white" : "bg-[var(--shell-card-bg)] hover:bg-[var(--shell-nav-hover-bg)]"}`}
 >
 {t("dashboard.personnel.hrPlus.recruiting.tableView")}
 </Link>
 <Link
 href={`/dashboard/hr/hr-plus-recruiting?view=pipeline${q ? `&q=${q}` : ""}${filterStatus ? `&status=${filterStatus}` : ""}${filterStage ? `&stage=${filterStage}` : ""}${filterSource ? `&source=${filterSource}` : ""}`}
 className={`rounded-[5px] border px-3 py-1.5 text-xs font-medium ${viewMode === "pipeline" ? "bg-company-primary text-white" : "bg-[var(--shell-card-bg)] hover:bg-[var(--shell-nav-hover-bg)]"}`}
 >
 {t("dashboard.personnel.hrPlus.recruiting.pipelineView")}
 </Link>
 </div>
 {/* Pipeline Kanban View */}
 {viewMode === "pipeline" ? (
 <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
 {STAGE_ORDER.map((stage) => {
 const label = t(`recruiting.stages.${stage}`) || stage;
 const stageCandidates = rows.filter((c) => c.current_stage === stage && c.status === "ACTIVE");
 return (
 <div key={stage} className="rounded-[5px] border bg-[var(--color-neutral-100)] p-2">
 <div className="text-xs font-semibold text-[var(--shell-text-secondary)] mb-2 text-center border-b pb-2">
 {label} ({stageCandidates.length})
 </div>
 <div className="space-y-2">
 {stageCandidates.map((c) => (
 <Link
 key={c.id}
 href={`/dashboard/hr/hr-plus-recruiting/${c.id}`}
 className="block rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-2 hover:shadow-sm transition-shadow"
 >
 <div className="text-sm font-medium">{c.last_name}, {c.first_name}</div>
 <div className="text-xs text-[var(--shell-text-muted)]">{c.position_applied ?? t("dashboard.personnel.hrPlus.recruiting.noPosition")}</div>
 <div className="mt-1 flex items-center justify-between">
 <StarRating value={c.rating} />
 {c.source && (
 <span className="text-[10px] bg-[var(--color-neutral-100)] rounded px-1">{c.source ? (t(`recruiting.source.${c.source}`) || c.source) : ""}</span>
 )}
 </div>
 {c.tags && c.tags.length > 0 && (
 <div className="mt-1 flex flex-wrap gap-1">
 {c.tags.slice(0, 3).map((tag) => (
 <span key={tag} className="ui-surface-brand-tint text-company-primary text-[10px] rounded px-1">{tag}</span>
 ))}
 </div>
 )}
 </Link>
 ))}
 {stageCandidates.length === 0 && (
 <div className="text-center text-xs text-[var(--shell-text-muted)] py-4">{t("dashboard.personnel.hrPlus.recruiting.none")}</div>
 )}
 </div>
 </div>
 );
 })}
 </div>
 ) : (
 /* Table View */
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
 <div className="border-b px-4 py-3">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.recruiting.candidates")} ({rows.length})</div>
 </div>
 <div className="overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-4 py-2 font-medium">{t("common.name")}</th>
 <th className="px-4 py-2 font-medium">{t("recruiting.position")}</th>
 <th className="px-4 py-2 font-medium">{t("hr.department")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.recruiting.stage")}</th>
 <th className="px-4 py-2 font-medium">{t("common.status")}</th>
 <th className="px-4 py-2 font-medium">{t("recruiting.rating")}</th>
<th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.recruiting.source")}</th>
<th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrPlus.recruiting.receivedAt")}</th>
 <th className="px-4 py-2 font-medium"></th>
 </tr>
 </thead>
 <tbody>
 {rows.length === 0 ? (
 <tr className="border-t">
 <td colSpan={9} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
 {t("dashboard.personnel.hrPlus.recruiting.noCandidates")}
 </td>
 </tr>
 ) : (
 rows.map((c) => {
 const name = `${c.last_name}, ${c.first_name}`;
 const createdAt = fmt.date(c.created_at);
 const statusColor = STATUS_COLORS[c.status] ?? "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]";
 const statusLabel = t(`recruiting.status.${c.status}`) ?? c.status;
 const stageLabel = t(`recruiting.stages.${c.current_stage}`) ?? c.current_stage;
 return (
 <tr key={c.id} className="border-t hover:bg-[var(--shell-nav-hover-bg)]">
 <td className="px-4 py-2">
 <Link
 href={`/dashboard/hr/hr-plus-recruiting/${c.id}`}
 className="font-medium hover:underline"
 >
 {name}
 </Link>
 {c.email ? <div className="text-xs text-[var(--shell-text-muted)]">{c.email}</div> : null}
 {c.tags && c.tags.length > 0 && (
 <div className="flex flex-wrap gap-1 mt-0.5">
 {c.tags.slice(0, 3).map((tag) => (
 <span key={tag} className="ui-surface-brand-tint text-company-primary text-[10px] rounded px-1">{tag}</span>
 ))}
 </div>
 )}
 </td>
 <td className="px-4 py-2">{c.position_applied ?? "—"}</td>
 <td className="px-4 py-2">{c.departments?.name ?? "—"}</td>
 <td className="px-4 py-2">
 <span className="rounded bg-[var(--color-neutral-100)] px-2 py-0.5 text-xs">{stageLabel}</span>
 </td>
 <td className="px-4 py-2">
 <span className={`rounded px-2 py-0.5 text-xs ${statusColor}`}>{statusLabel}</span>
 </td>
 <td className="px-4 py-2">
 <StarRating value={c.rating} />
 </td>
 <td className="px-4 py-2 text-xs text-[var(--shell-text-secondary)]">
 {c.source ? (t(`recruiting.source.${c.source}`) || c.source) : "—"}
 </td>
 <td className="px-4 py-2 text-[var(--shell-text-secondary)]">{createdAt}</td>
 <td className="px-4 py-2">
 <Link
 href={`/dashboard/hr/hr-plus-recruiting/${c.id}`}
 className="rounded-[5px] border border-[var(--shell-border-strong)] px-2 py-1 text-xs hover:bg-[var(--shell-muted-bg)]"
 >
 {t("common.details")}
 </Link>
 </td>
 </tr>
 );
 })
 )}
 </tbody>
 </table>
 </div>
 </div>
 )}
 </div>
 );
}
