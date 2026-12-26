"use client";
import { Button } from "@/components/ui/button";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { updateCandidateStage, addCandidateNote, hireCandidate, rejectCandidate } from "../actions";
type Candidate = {
 id: string;
 first_name: string;
 last_name: string;
 email: string | null;
 phone: string | null;
 position_applied: string | null;
 current_stage: string;
 status: string;
 source: string | null;
 earliest_start_date: string | null;
 salary_expectation_min: number | null;
 salary_expectation_max: number | null;
 salary_expectation_currency: string | null;
 notes: string | null;
 resume_path: string | null;
 cover_letter_path: string | null;
 hired_employee_id: string | null;
 hired_at: string | null;
 created_at: string;
 departments: { name: string } | null;
 locations: { name: string } | null;
};
type Activity = {
 id: string;
 activity_type: string;
 title: string | null;
 description: string | null;
 from_stage: string | null;
 to_stage: string | null;
 created_at: string;
};
const STATUS_COLORS: Record<string, string> = {
 ACTIVE: "bg-[var(--theme-badge-soft-bg)] text-company-primary border-[var(--theme-card-accent-border)]",
 HIRED: "ui-status ui-status--ok",
 REJECTED: "ui-status ui-status--bad",
 WITHDRAWN: "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)] border-input",
};
const ACTIVITY_ICONS: Record<string, string> = {
 STAGE_CHANGE: "→",
 NOTE: "📝",
 EMAIL: "✉️",
 INTERVIEW: "🎤",
 CALL: "📞",
 OFFER: "💼",
 REJECTION: "❌",
};
export default function CandidateDetailClient({
 candidate,
 activities,
 referralName,
 stages,
}: {
 candidate: Candidate;
 activities: Activity[];
 referralName: string | null;
 stages: string[];
}) {
 const t = useT();
 const fmt = useRegionalFormatters();
 const searchParams = useSearchParams();
 const urlOk = searchParams.get("ok");
 const urlError = searchParams.get("error");
 const [banner, setBanner] = React.useState<{ type: "ok" | "error"; msg: string } | null>(null);
 const [showNoteForm, setShowNoteForm] = React.useState(false);
 const [showRejectForm, setShowRejectForm] = React.useState(false);
 React.useEffect(() => {
 if (urlOk) {
 const msgs: Record<string, string> = {
 created: t("dashboard.personnel.hrPlus.recruiting.successCreated"),
 stage_updated: t("dashboard.personnel.hrPlus.recruiting.successStageUpdated"),
 note_added: t("dashboard.personnel.hrPlus.recruiting.successNoteAdded"),
 hired: t("dashboard.personnel.hrPlus.recruiting.successHired"),
 rejected: t("dashboard.personnel.hrPlus.recruiting.successRejected"),
 };
 setBanner({ type: "ok", msg: msgs[urlOk] ?? t("common.success") });
 const timeout = setTimeout(() => setBanner(null), 4000);
 return () => clearTimeout(timeout);
 } else if (urlError) {
 setBanner({ type: "error", msg: decodeURIComponent(urlError) });
 const timeout = setTimeout(() => setBanner(null), 8000);
 return () => clearTimeout(timeout);
 }
 }, [urlOk, urlError, t]);
 const fullName = `${candidate.first_name} ${candidate.last_name}`;
 const isActive = candidate.status === "ACTIVE";
 const isHired = candidate.status === "HIRED";
 const isRejected = candidate.status === "REJECTED";
 const currentStageIndex = stages.indexOf(candidate.current_stage);
 return (
 <div className="space-y-6">
 {banner ? (
 <div
 className={[
 "rounded-[5px] border px-4 py-3 text-sm",
 banner.type === "ok" ? "ui-status ui-status--ok" : "ui-status ui-status--bad",
 ].join(" ")}
 >
 {banner.type === "ok" ? "✓ " : "✗ "}
 {banner.msg}
 </div>
 ) : null}
 {/* Header */}
 <div className="flex items-start justify-between gap-4">
 <div>
  <div className="flex items-center gap-3 mt-2">
 <ShellPageTitle title={fullName} />
 <span className={`rounded-[5px] border px-2 py-0.5 text-sm ${STATUS_COLORS[candidate.status]}`}>
 {candidate.status === "ACTIVE" ? t("common.active") : candidate.status === "HIRED" ? t("dashboard.personnel.hrPlus.recruiting.hired") : candidate.status === "REJECTED" ? t("dashboard.personnel.hrPlus.recruiting.rejected") : candidate.status}
 </span>
 </div>
 <div className="text-sm text-[var(--shell-text-secondary)] mt-1">
 {candidate.position_applied ?? t("dashboard.personnel.hrPlus.recruiting.noPositionGiven")}
 {candidate.departments?.name ? ` • ${candidate.departments.name}` : ""}
 {candidate.locations?.name ? ` • ${candidate.locations.name}` : ""}
 </div>
 </div>
 {isActive ? (
 <div className="flex gap-2">
 <form action={hireCandidate}>
 <input type="hidden" name="_candidate_id" value={candidate.id} />
 <Button variant="success" size="sm" type="submit" onClick={(e) => {
 if (!confirm(t("dashboard.personnel.hrPlus.recruiting.hireConfirm", { name: fullName }))) {
 e.preventDefault();
 }
 }}
 >
 {t("dashboard.personnel.hrPlus.recruiting.hire")}
 </Button>
 </form>
 <Button variant="outline" size="sm" type="button" onClick={() => setShowRejectForm(true)}
 className="rounded-[5px] border border-[var(--status-bad-border)] px-3 py-2 text-sm text-[var(--status-bad-fg)] hover:bg-[var(--status-bad-bg)]"
 >
 {t("dashboard.personnel.hrPlus.recruiting.reject")}
 </Button>
 </div>
 ) : isHired && candidate.hired_employee_id ? (
 <Button
 variant="outline"
 size="sm"
 nativeButton={false}
 render={<Link href={Routes.hr.employee(candidate.hired_employee_id!)} />}
 >
 {t("dashboard.personnel.hrPlus.recruiting.toEmployee")}
 </Button>
 ) : null}
 </div>
 {/* Reject Form Modal */}
 {showRejectForm ? (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4">
 <div className="text-sm font-medium mb-2">{t("dashboard.personnel.hrPlus.recruiting.rejectTitle")}</div>
 <form action={rejectCandidate} className="space-y-3">
 <input type="hidden" name="_candidate_id" value={candidate.id} />
 <label className="text-sm block">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.reasonOptional")}</div>
 <Textarea name="reason" rows={3} className="w-full" placeholder={t("dashboard.personnel.hrPlus.recruiting.reasonPlaceholder")} />
 </label>
 <div className="flex gap-2">
 <Button variant="destructive" size="sm" type="submit">
 {t("dashboard.personnel.hrPlus.recruiting.confirmReject")}
 </Button>
 <Button variant="outline" size="sm" type="button" onClick={() => setShowRejectForm(false)}>
 {t("common.cancel")}
 </Button>
 </div>
 </form>
 </div>
 ) : null}
 {/* Pipeline Progress */}
 {isActive ? (
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-sm font-medium mb-3">{t("dashboard.personnel.hrPlus.recruiting.pipelineStage")}</div>
 <div className="flex items-center gap-1 overflow-x-auto pb-2">
 {stages.filter((s) => s !== "Eingestellt" && s !== "Abgesagt").map((stage, idx) => {
 const isCurrent = stage === candidate.current_stage;
 const isPast = idx < currentStageIndex;
 return (
 <form key={stage} action={updateCandidateStage} className="flex-shrink-0">
 <input type="hidden" name="_candidate_id" value={candidate.id} />
 <input type="hidden" name="new_stage" value={stage} />
 <input type="hidden" name="current_stage" value={candidate.current_stage} />
 <Button variant="outline" size="sm" type="submit" disabled={isCurrent} className={[ "rounded px-3 py-1.5 text-xs font-medium border transition-colors", isCurrent ? "bg-company-primary text-white border-company-primary" : isPast ? "bg-[var(--theme-badge-soft-bg)] text-company-primary border-[var(--theme-card-accent-border)] hover:bg-[color-mix(in_srgb,var(--theme-brand-primary)_20%,var(--shell-muted-bg))]" : "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)] border-[var(--shell-border-subtle)] hover:bg-[var(--shell-nav-hover-bg)]", ].join(" ")}>
 {stage}
 </Button>
 </form>
 );
 })}
 </div>
 </div>
 ) : null}
 <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
 {/* Left Column: Details */}
 <div className="lg:col-span-1 space-y-4">
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-3">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.recruiting.contact")}</div>
 <div className="text-sm">
 <div className="text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.recruiting.email")}</div>
 <div className="break-all">{candidate.email ?? "—"}</div>
 </div>
 <div className="text-sm">
 <div className="text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.recruiting.phone")}</div>
 <div>{candidate.phone ?? "—"}</div>
 </div>
 </div>
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-3">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.recruiting.application")}</div>
 <div className="text-sm">
 <div className="text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.recruiting.source")}</div>
 <div>{candidate.source ?? "—"}</div>
 </div>
 {referralName ? (
 <div className="text-sm">
 <div className="text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.recruiting.referredBy")}</div>
 <div>{referralName}</div>
 </div>
 ) : null}
 <div className="text-sm">
 <div className="text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.recruiting.earliestStart")}</div>
 <div>{candidate.earliest_start_date ?? "—"}</div>
 </div>
 <div className="text-sm">
 <div className="text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrPlus.recruiting.receivedOn")}</div>
 <div>{fmt.date(candidate.created_at)}</div>
 </div>
 </div>
 {candidate.salary_expectation_min || candidate.salary_expectation_max ? (
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-3">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.recruiting.salaryExpectation")}</div>
 <div className="text-sm">
 {candidate.salary_expectation_min && candidate.salary_expectation_max
 ? `${fmt.number(candidate.salary_expectation_min)} - ${fmt.number(candidate.salary_expectation_max)} ${candidate.salary_expectation_currency}`
 : candidate.salary_expectation_min
 ? `ab ${fmt.number(candidate.salary_expectation_min)} ${candidate.salary_expectation_currency}`
 : `bis ${candidate.salary_expectation_max != null ? fmt.number(candidate.salary_expectation_max) : ""} ${candidate.salary_expectation_currency}`}
 </div>
 </div>
 ) : null}
 {/* Documents Section */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-3">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.recruiting.documents")}</div>
 {candidate.resume_path ? (
 <div className="text-sm flex items-center justify-between">
 <span>📄 {t("dashboard.personnel.hrPlus.recruiting.resume")}</span>
 <span className="text-[var(--status-ok-fg)] text-xs">{t("dashboard.personnel.hrPlus.recruiting.uploaded")}</span>
 </div>
 ) : (
 <div className="text-sm">
 <div className="text-[var(--shell-text-secondary)] mb-1">{t("dashboard.personnel.hrPlus.recruiting.resume")}</div>
 <input
 type="file"
 accept=".pdf,.doc,.docx"
 className="text-xs w-full"
 onChange={async (e) => {
 const file = e.target.files?.[0];
 if (!file) return;
 const formData = new FormData();
 formData.append("file", file);
 formData.append("file_type", "resume");
 try {
 const res = await fetch(`/dashboard/hr/hr-plus-recruiting/${candidate.id}/upload`, {
 method: "POST",
 body: formData,
 });
 if (res.ok) {
 window.location.reload();
 } else {
 const err = await res.json();
 alert(err.error || "Upload fehlgeschlagen");
 }
 } catch {
 alert("Upload fehlgeschlagen");
 }
 }}
 />
 </div>
 )}
 {candidate.cover_letter_path ? (
 <div className="text-sm flex items-center justify-between">
 <span>📄 {t("dashboard.personnel.hrPlus.recruiting.coverLetter")}</span>
 <span className="text-[var(--status-ok-fg)] text-xs">{t("dashboard.personnel.hrPlus.recruiting.uploaded")}</span>
 </div>
 ) : (
 <div className="text-sm">
 <div className="text-[var(--shell-text-secondary)] mb-1">{t("dashboard.personnel.hrPlus.recruiting.coverLetter")}</div>
 <input
 type="file"
 accept=".pdf,.doc,.docx"
 className="text-xs w-full"
 onChange={async (e) => {
 const file = e.target.files?.[0];
 if (!file) return;
 const formData = new FormData();
 formData.append("file", file);
 formData.append("file_type", "cover_letter");
 try {
 const res = await fetch(`/dashboard/hr/hr-plus-recruiting/${candidate.id}/upload`, {
 method: "POST",
 body: formData,
 });
 if (res.ok) {
 window.location.reload();
 } else {
 const err = await res.json();
 alert(err.error || t("dashboard.personnel.hrPlus.recruiting.uploadFailed"));
 }
 } catch {
 alert(t("dashboard.personnel.hrPlus.recruiting.uploadFailed"));
 }
 }}
 />
 </div>
 )}
 <div className="text-xs text-[var(--shell-text-muted)] mt-2">
 {t("dashboard.personnel.hrPlus.recruiting.allowedFormats")}
 </div>
 </div>
 {candidate.notes ? (
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-2">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.recruiting.notes")}</div>
 <div className="text-sm text-[var(--shell-text-secondary)] whitespace-pre-wrap">{candidate.notes}</div>
 </div>
 ) : null}
 </div>
 {/* Right Column: Activity Timeline */}
 <div className="lg:col-span-2">
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="flex items-center justify-between mb-4">
 <div className="text-sm font-medium">{t("dashboard.personnel.hrPlus.recruiting.activities")}</div>
 <button
 type="button"
 onClick={() => setShowNoteForm(!showNoteForm)}
 className="rounded-[5px] border border-[var(--shell-border-strong)] px-2 py-1 text-xs hover:bg-[var(--shell-muted-bg)]"
 >
 + {t("dashboard.personnel.hrPlus.recruiting.addNote")}
 </button>
 </div>
 {showNoteForm ? (
 <form action={addCandidateNote} className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3 mb-4 bg-[var(--color-neutral-100)]">
 <input type="hidden" name="_candidate_id" value={candidate.id} />
 <label className="text-sm block mb-2">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.recruiting.title")}</div>
 <Input name="title" className="w-full" placeholder={t("dashboard.personnel.hrPlus.recruiting.titlePlaceholder")}  />
 </label>
 <label className="text-sm block mb-3">
 <div className="mb-1">{t("common.description")}</div>
 <Textarea name="description" rows={3} className="w-full" placeholder={t("dashboard.personnel.hrPlus.recruiting.descriptionPlaceholder")} />
 </label>
 <div className="flex gap-2">
 <Button variant="default" size="sm" type="submit">
 {t("common.save")}
 </Button>
 <Button variant="outline" size="sm" type="button" onClick={() => setShowNoteForm(false)}>
 {t("common.cancel")}
 </Button>
 </div>
 </form>
 ) : null}
 <div className="space-y-3">
 {activities.length === 0 ? (
 <div className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.recruiting.noActivities")}</div>
 ) : (
 activities.map((a) => {
 const icon = ACTIVITY_ICONS[a.activity_type] ?? "•";
 const formattedDate = fmt.date(a.created_at);
 const formattedTime = fmt.time(a.created_at);
 return (
 <div key={a.id} className="flex gap-3 border-l-2 border-[var(--shell-border-subtle)] pl-4 py-2">
 <div className="text-lg">{icon}</div>
 <div className="flex-1">
 <div className="text-sm font-medium">{a.title ?? a.activity_type}</div>
 {a.description ? (
 <div className="text-sm text-[var(--shell-text-secondary)] mt-0.5">{a.description}</div>
 ) : null}
 {a.from_stage && a.to_stage ? (
 <div className="text-xs text-[var(--shell-text-muted)] mt-1">
 {a.from_stage} → {a.to_stage}
 </div>
 ) : null}
 <div className="text-xs text-[var(--shell-text-muted)] mt-1">{formattedDate} um {formattedTime}</div>
 </div>
 </div>
 );
 })
 )}
 </div>
 </div>
 </div>
 </div>
 </div>
 );
}
