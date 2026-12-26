"use client";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import * as React from "react";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { employeeDetailHref, type EmployeeDetailTab } from "@/lib/hr/employee-detail-href";
import { useEmployeeDetailTabFormDirty } from "../use-employee-detail-tab-form-dirty";
import { Routes } from "@/lib/routes";
import { useI18n } from "@/i18n/I18nProvider";
import type { EmployeeDetailPayload } from "./types";
import CustomFieldsSection from "./CustomFieldsSection";
import { EntityNotesPanel } from "@/components/notes/EntityNotesPanel";
import { addDocument, updateDocument, deleteDocument, addEmployment, updateEmployment, deleteEmployment, updateEmployeeCore, upsertEmployeeProfile, upsertCustomFields, addPayAssignment, updatePayAssignment, deletePayAssignment, addEmploymentWithContractType, updateEmploymentWithContractType, addAssignment, updateAssignment, deleteAssignment, initializeContractTypes } from "./actions";
import { EmployeeMemberProjectsDialog } from "../EmployeeMemberProjectsDialog";
import { Textarea } from "@/components/ui/textarea";
import { birthDateCalendarBounds, DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import {
  EMPLOYEE_STATUS_VALUES,
  normalizeEmployeeStatus,
} from "@/lib/hr/employee-status";
import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import { useFilePreview } from "@/hooks/use-file-preview";
import { hrDocumentPreviewFileName } from "@/lib/hr/hr-document-preview-file-name";
import { hrAuditFieldLabel } from "@/lib/hr/audit-field-label";
import { TimesheetUploadPanel } from "./TimesheetUploadPanel";
import { employeeFormErrorMessageKey } from "@/lib/hr/employee-form-error";
import {
  EMPLOYEE_DOCUMENT_CATEGORIES,
  employeeDocumentCategoryI18nKey,
} from "@/lib/hr/employee-document-storage";
type TabKey = "core" | "org" | "profile" | "employment" | "documents" | "roles" | "custom" | "history" | "pay" | "assignments";
const VALID_TABS: TabKey[] = ["core", "org", "profile", "employment", "documents", "roles", "custom", "history", "pay", "assignments"];
function isValidTab(t: string | null): t is TabKey {
 return VALID_TABS.includes(t as TabKey);
}
const BASE = "dashboard.personnel.hrCore.employees" as const;

function formatProjectLabel(project: { code: string | null; name: string }) {
 return project.code ? `${project.code} – ${project.name}` : project.name;
}

type EmployeeDetailClientProps = {
  data: EmployeeDetailPayload;
  tab: EmployeeDetailTab;
  onTabFormDirtyChange?: (dirty: boolean) => void;
};

export default function EmployeeDetailClient(props: EmployeeDetailClientProps) {
 const { data, tab: panelTab, onTabFormDirtyChange } = props;
 const { t } = useI18n();
 const { target, openFile, close } = useFilePreview();
 const fmt = useRegionalFormatters();
 const router = useRouter();
 const searchParams = useSearchParams();
 const urlTab = searchParams.get("tab");
 const urlOk = searchParams.get("ok");
 const urlError = searchParams.get("error");
 const tab: TabKey = isValidTab(panelTab) ? panelTab : isValidTab(urlTab) ? urlTab : "core";
 const [banner, setBanner] = React.useState<{ type: "ok" | "error"; msg: string } | null>(null);
 const [editingEmploymentId, setEditingEmploymentId] = React.useState<string | null>(null);
 const [editingDocumentId, setEditingDocumentId] = React.useState<string | null>(null);
 const [uploadingDocId, setUploadingDocId] = React.useState<string | null>(null);
 const [uploadStatus, setUploadStatus] = React.useState<Record<string, "uploading" | "success" | "error">>({});
 // Helper function to calculate document status
 function getDocumentStatus(expiresAt: string | null): { label: string; color: string } | null {
 if (!expiresAt) return null;
 const today = new Date();
 const expDate = new Date(expiresAt);
 const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
 if (diffDays < 0) {
 return { label: t(`${BASE}.status.expired`), color: "ui-status ui-status--bad" };
 } else if (diffDays <= 30) {
 return { label: t(`${BASE}.status.expiringInDays`, { days: diffDays }), color: "ui-status ui-status--warn" };
 } else if (diffDays <= 90) {
 return { label: t(`${BASE}.status.expiringInDays`, { days: diffDays }), color: "ui-status ui-status--warn" };
 }
 return { label: t(`${BASE}.status.valid`), color: "ui-status ui-status--ok" };
 }
 const { notifyFormChange } = useEmployeeDetailTabFormDirty({
 tab: tab as EmployeeDetailTab,
 employeeId: data.employee.id,
 saved: Boolean(urlOk),
 onDirtyChange: onTabFormDirtyChange,
 });
 // Show banner from URL params
 React.useEffect(() => {
 if (urlOk) {
 setBanner({ type: "ok", msg: t(`${BASE}.sections.saved`) });
 const timer = setTimeout(() => setBanner(null), 4000);
 return () => clearTimeout(timer);
 } else if (urlError) {
 const decoded = decodeURIComponent(urlError);
 setBanner({
 type: "error",
 msg:
 employeeFormErrorMessageKey(decoded)
 ? t(`${BASE}.${employeeFormErrorMessageKey(decoded)}`)
 : decoded,
 });
 const timerErr = setTimeout(() => setBanner(null), 8000);
 return () => clearTimeout(timerErr);
 } else {
 setBanner(null);
 }
 }, [urlOk, urlError, t]);
 const urlFeedbackRefreshDone = React.useRef(false);
 React.useEffect(() => {
 if (!(urlOk || urlError) || urlFeedbackRefreshDone.current) return;
 urlFeedbackRefreshDone.current = true;
 router.refresh();
 }, [urlOk, urlError, router]);
 const emp = data.employee;
 const prof = data.profile;
 const [photoUrl, setPhotoUrl] = React.useState<string | null>(emp.photo_url ?? null);
 const [photoUploading, setPhotoUploading] = React.useState(false);
 const fullName = `${emp.first_name} ${emp.last_name}`.trim();
 const normalizedStatus = normalizeEmployeeStatus(emp.status);
 // Get current job title from the latest valid employment entry
 const today = new Date().toISOString().slice(0, 10);
 const currentEmployment = data.employments.find((e) => {
 const from = e.valid_from ?? "";
 const to = e.valid_to ?? "9999-12-31";
 return from <= today && today <= to;
 }) ?? data.employments[0]; // fallback to most recent
 const currentJobTitle: string = currentEmployment?.job_title ?? emp.job_title ?? "";
 // File upload handler
 async function handleFileUpload(file: File, documentId?: string) {
 const targetId = documentId || "new";
 setUploadStatus((prev) => ({ ...prev, [targetId]: "uploading" }));
 setUploadingDocId(targetId);
 try {
 const formData = new FormData();
 formData.append("file", file);
 if (documentId) {
 formData.append("document_id", documentId);
 }
 const res = await fetch(`/dashboard/hr/hr-core-employees/${emp.id}/upload`, {
 method: "POST",
 body: formData,
 });
 const result = await res.json();
 if (res.ok && result.success) {
 setUploadStatus((prev) => ({ ...prev, [targetId]: "success" }));
 setBanner({ type: "ok", msg: t(`${BASE}.form.fileUploadSuccess`) });
 // Reload page to show updated data
 if (documentId) {
 window.location.assign(employeeDetailHref(emp.id, tab));
 }
 } else {
 setUploadStatus((prev) => ({ ...prev, [targetId]: "error" }));
 setBanner({ type: "error", msg: result.error || t(`${BASE}.form.uploadFailed`) });
 }
 } catch (err) {
 setUploadStatus((prev) => ({ ...prev, [targetId]: "error" }));
 setBanner({ type: "error", msg: t(`${BASE}.form.uploadFailed`) });
 } finally {
 setUploadingDocId(null);
 setTimeout(() => setBanner(null), 4000);
 }
 }
 return (
 <div className="space-y-6">
 <EntityNotesPanel entityType="employee" entityId={emp.id} createViaShell canWrite={data.canEdit} />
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
 <div className="flex flex-wrap items-start gap-4">
 <div className="flex min-w-0 items-center gap-4">
 {/* Employee Photo */}
 <div className="relative group">
 {photoUrl ? (
 <Image
 src={photoUrl}
 alt={t(`${BASE}.form.photoAlt`, { fullName })}
 width={64}
 height={64}
 className="h-16 w-16 rounded-full object-cover ring-2 ring-[var(--shell-border-subtle)]"
 unoptimized
 />
 ) : (
 <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--shell-muted-bg)] text-lg font-bold text-[var(--shell-text-secondary)]">
 {(emp.first_name?.[0] ?? "").toUpperCase()}{(emp.last_name?.[0] ?? "").toUpperCase()}
 </span>
 )}
 {data.canEdit && (
 <label className="absolute inset-0 flex cursor-pointer items-center justify-center rounded-full bg-black/40 text-white text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity">
 {photoUploading ? "…" : t("hr.photo")}
 <input
 type="file"
 accept="image/jpeg,image/png,image/webp"
 className="hidden"
 onChange={async (e) => {
 const file = e.target.files?.[0];
 if (!file) return;
 if (file.size > 2 * 1024 * 1024) {
 setBanner({ type: "error", msg: t(`${BASE}.form.fileTooLarge`) });
 return;
 }
 setPhotoUploading(true);
 try {
 const fd = new FormData();
 fd.append("photo", file);
 const res = await fetch(`/dashboard/hr/hr-core-employees/${emp.id}/photo`, {
 method: "POST",
 body: fd,
 });
 const result = await res.json();
 if (res.ok && result.success) {
 setPhotoUrl(result.photo_url);
 setBanner({ type: "ok", msg: t(`${BASE}.form.photoSaved`) });
 } else {
 setBanner({ type: "error", msg: result.error || t(`${BASE}.form.photoUploadFailed`) });
 }
 } catch {
 setBanner({ type: "error", msg: t(`${BASE}.form.photoUploadFailed`) });
 } finally {
 setPhotoUploading(false);
 setTimeout(() => setBanner(null), 4000);
 }
 }}
 />
 </label>
 )}
 </div>
 <div className="min-w-0">
 <div className="text-sm text-[var(--shell-text-secondary)]">{t(`${BASE}.form.employeeLabel`)}</div>
 <div className="text-2xl font-semibold text-[var(--shell-text-primary)] break-words">{fullName}</div>
 <div className="mt-1 text-sm text-[var(--shell-text-secondary)]">
 {emp.employee_number ? `#${emp.employee_number}` : null}
 {emp.code ? (emp.employee_number ? ` • ${emp.code}` : emp.code) : null}
 </div>
 </div>
 </div>
 </div>
 {/* Limit Warnings Banner */}
 {data.limitWarnings && data.limitWarnings.length > 0 && (
 <div className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-3">
 <div className="text-sm font-medium text-[var(--status-warn-fg)]">{t(`${BASE}.sections.limitWarnings`)}</div>
 {data.limitWarnings.map((w, i) => (
 <div key={i} className={`text-sm ${w.severity === 'ERROR' ? 'text-[var(--status-bad-fg)]' : 'text-[var(--status-warn-fg)]'}`}>
 {w.warning_message}: {w.current_value.toFixed(2)} / {w.limit_value.toFixed(2)}
 </div>
 ))}
 </div>
 )}
 {!data.canEdit ? (
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3 text-sm">
 {t(`${BASE}.form.readOnlyRoles`, { roles: data.myRoles.join(", ") || "(none)" })}
 </div>
 ) : null}
 {data.managerWarning ? (
 <div className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-3 text-sm text-[var(--status-warn-fg)]">
 ⚠️ <strong>{t(`${BASE}.sections.managerWarning`)}</strong> {data.managerWarning}
 </div>
 ) : null}
 {tab === "core" ? (
 <div>
 <form id="employee-detail-form-core" action={updateEmployeeCore} className="grid grid-cols-1 gap-3">
 <input type="hidden" name="_employee_id" value={emp.id} />
 <input type="hidden" name="_tab" value="core" />
 <input type="hidden" name="department_id" defaultValue={emp.department_id ?? ""} />
 <input type="hidden" name="location_id" defaultValue={emp.location_id ?? ""} />
 <input type="hidden" name="cost_center_id" defaultValue={emp.cost_center_id ?? ""} />
 <input type="hidden" name="manager_employee_id" defaultValue={emp.manager_employee_id ?? ""} />
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.firstName`)}</div>
 <Input name="first_name" defaultValue={emp.first_name} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.lastName`)}</div>
 <Input name="last_name" defaultValue={emp.last_name} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.employeeNumber`)}</div>
 <Input name="employee_number" defaultValue={emp.employee_number ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("common.code")}</div>
 <Input name="code" defaultValue={emp.code ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.loginEmail`)}</div>
 <Input name="email" defaultValue={emp.email ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.workEmail`)}</div>
 <Input name="work_email" defaultValue={emp.work_email ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t("common.phone")}</div>
 <Input name="phone" defaultValue={emp.phone ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.jobTitle`)}</div>
 <Input name="job_title" value={currentJobTitle || ""} readOnly className="w-full bg-[var(--color-neutral-100)] cursor-not-allowed"  />
 <div className="mt-1 text-xs text-[var(--shell-text-muted)]">{t(`${BASE}.form.jobTitleFromEmployment`)}</div>
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.birthDate`)}</div>
 <DatePicker
 className="w-full"
 name="birth_date"
 defaultValue={emp.birth_date ?? ""}
 disabled={!data.canEdit}
 captionLayout="dropdown"
 reverseYears
 onChange={notifyFormChange}
 {...birthDateCalendarBounds()}
 />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.nationality`)}</div>
 <Input name="nationality" defaultValue={emp.nationality ?? ""} placeholder={t(`${BASE}.form.nationalityPlaceholder`)} maxLength={2} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.status`)}</div>
 <NativeSelect
 name="status"
 defaultValue={normalizedStatus}
 className="w-full"
 disabled={!data.canEdit}
 >
 {EMPLOYEE_STATUS_VALUES.map((value) => (
 <option key={value} value={value}>
 {t(`${BASE}.status.${value}`)}
 </option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm flex items-center gap-2 pt-6">
 <input type="checkbox" name="is_active" defaultChecked={emp.is_active} disabled={!data.canEdit}  className="size-4 rounded-[5px] border border-input" />
 <span>{t(`${BASE}.form.isActive`)}</span>
 </label>
 </div>
 </form>
 </div>
 ) : null}
 {tab === "org" ? (
 <div>
 <form id="employee-detail-form-org" action={updateEmployeeCore} className="grid grid-cols-1 gap-3">
 <input type="hidden" name="_employee_id" value={emp.id} />
 <input type="hidden" name="_tab" value="org" />
 <input type="hidden" name="first_name" defaultValue={emp.first_name} />
 <input type="hidden" name="last_name" defaultValue={emp.last_name} />
 <input type="hidden" name="employee_number" defaultValue={emp.employee_number ?? ""} />
 <input type="hidden" name="code" defaultValue={emp.code ?? ""} />
 <input type="hidden" name="email" defaultValue={emp.email ?? ""} />
 <input type="hidden" name="work_email" defaultValue={emp.work_email ?? ""} />
 <input type="hidden" name="phone" defaultValue={emp.phone ?? ""} />
 <input type="hidden" name="job_title" value={currentJobTitle || ""} readOnly />
 <input type="hidden" name="birth_date" defaultValue={emp.birth_date ?? ""} />
 <input type="hidden" name="nationality" defaultValue={emp.nationality ?? ""} />
 <input type="hidden" name="status" defaultValue={emp.status} />
 <input type="hidden" name="is_active" defaultValue={emp.is_active ? "1" : "0"} />
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.department`)}</div>
 <NativeSelect name="department_id" defaultValue={emp.department_id ?? ""} className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 {data.departments.map((d) => (
 <option key={d.id} value={d.id}>{d.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.location`)}</div>
 <NativeSelect name="location_id" defaultValue={emp.location_id ?? ""} className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 {data.locations.map((l) => (
 <option key={l.id} value={l.id}>{l.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.manager`)}</div>
 <NativeSelect name="manager_employee_id" defaultValue={emp.manager_employee_id ?? ""} className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 {data.managers.map((m) => (
 <option key={m.id} value={m.id}>{m.label}</option>
 ))}
 </NativeSelect>
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.costCenter`)}</div>
 <NativeSelect name="cost_center_id" defaultValue={emp.cost_center_id ?? ""} className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 {data.costCenters.map((c) => (
 <option key={c.id} value={c.id}>{c.code ? `${c.code} - ${c.name}` : c.name}</option>
 ))}
 </NativeSelect>
 <div className="mt-1 text-xs text-[var(--shell-text-muted)]">
 {t(`${BASE}.form.costCenterHint`)}
 </div>
 </label>
 </div>
 </form>
 </div>
 ) : null}
 {tab === "profile" ? (
 <div>
 <form id="employee-detail-form-profile" action={upsertEmployeeProfile} className="grid grid-cols-1 gap-3">
 <input type="hidden" name="_employee_id" value={emp.id} />
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.privateEmail`)}</div>
 <Input name="private_email" defaultValue={prof?.private_email ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.mobilePhone`)}</div>
 <Input name="mobile_phone" defaultValue={prof?.mobile_phone ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.addressLine1`)}</div>
 <Input name="address_line1" defaultValue={prof?.address_line1 ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.addressLine2`)}</div>
 <Input name="address_line2" defaultValue={prof?.address_line2 ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.postalCode`)}</div>
 <Input name="postal_code" defaultValue={prof?.postal_code ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm sm:col-span-2">
 <div className="mb-1">{t("common.city")}</div>
 <Input name="city" defaultValue={prof?.city ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.countryCode`)}</div>
 <Input name="country_code" defaultValue={prof?.country_code ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.preferredLanguage`)}</div>
 <Input name="preferred_language" defaultValue={prof?.preferred_language ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="mt-2 border-t pt-3 text-sm font-semibold">{t(`${BASE}.form.emergencyContact`)}</div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.emergencyContactName`)}</div>
 <Input name="emergency_contact_name" defaultValue={prof?.emergency_contact_name ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.emergencyContactRelationship`)}</div>
 <Input name="emergency_contact_relationship" defaultValue={prof?.emergency_contact_relationship ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.emergencyContactPhone`)}</div>
 <Input name="emergency_contact_phone" defaultValue={prof?.emergency_contact_phone ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 </form>
 </div>
 ) : null}
 {tab === "employment" ? (
 <div className="space-y-4">
 <div className="space-y-3 border-t border-[var(--shell-border-subtle)] pt-4 first:border-t-0 first:pt-0">
 <div className="text-sm font-medium mb-2">{t(`${BASE}.form.newEmploymentEntry`)}</div>
 <form action={addEmploymentWithContractType} className="grid grid-cols-1 gap-3">
 <input type="hidden" name="_employee_id" value={emp.id} />
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.validFrom`)}</div>
 <DatePicker className="w-full" name="valid_from" disabled={!data.canEdit} />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.validTo`)}</div>
 <DatePicker className="w-full" name="valid_to" disabled={!data.canEdit} />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.contractType`)}</div>
 <NativeSelect name="employment_kind" defaultValue="FULL_TIME" className="w-full" disabled={!data.canEdit}>
 <option value="FULL_TIME">{t(`${BASE}.employmentKind.FULL_TIME`)}</option>
 <option value="PART_TIME">{t(`${BASE}.employmentKind.PART_TIME`)}</option>
 <option value="MINIJOB">{t(`${BASE}.employmentKind.MINIJOB`)}</option>
 <option value="WORK_STUDENT">{t(`${BASE}.employmentKind.WORK_STUDENT`)}</option>
 <option value="APPRENTICE">{t(`${BASE}.employmentKind.APPRENTICE`)}</option>
 <option value="INTERNSHIP">{t(`${BASE}.employmentKind.INTERNSHIP`)}</option>
 <option value="TEMP_WORKER">{t(`${BASE}.employmentKind.TEMP_WORKER`)}</option>
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.weeklyHours`)}</div>
 <Input name="weekly_hours" type="number" step="0.5" className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.employer`)}</div>
 <NativeSelect name="legal_entity_id" className="w-full" disabled={!data.canEdit}>
 <option value="">{t(`${BASE}.form.noEmployer`)}</option>
 {data.legalEntities.map((le) => (
 <option key={le.id} value={le.id}>{le.name} ({le.country})</option>
 ))}
 </NativeSelect>
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.payType`)}</div>
 <NativeSelect name="pay_type" className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 <option value="SALARY">{t(`${BASE}.payType.SALARY`)}</option>
 <option value="HOURLY">{t(`${BASE}.payType.HOURLY`)}</option>
 <option value="TRAINING">{t(`${BASE}.form.trainingPay`)}</option>
 <option value="UNPAID">{t(`${BASE}.form.unpaid`)}</option>
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.salaryMonthly`)}</div>
 <Input name="monthly_salary" type="number" step="0.01" className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.hourlyRate`)}</div>
 <Input name="hourly_rate" type="number" step="0.01" className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm flex items-center gap-2">
 <input type="checkbox" name="is_limited_term" className="size-4 rounded-[5px] border border-input" disabled={!data.canEdit} />
 <span>{t(`${BASE}.form.limitedTerm`)}</span>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.contractEnd`)}</div>
 <DatePicker className="w-full" name="contract_end_date" disabled={!data.canEdit} />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.terminationReason`)}</div>
 <Input name="contract_end_reason" className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.department`)}</div>
 <NativeSelect name="department_id" className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 {data.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.location`)}</div>
 <NativeSelect name="location_id" className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 {data.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.jobTitle`)}</div>
 <Input name="job_title" className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.note`)}</div>
 <Input name="note" className="w-full" disabled={!data.canEdit}  />
 </label>
 <div>
 <Button variant="outline" size="sm" disabled={!data.canEdit} type="submit">{t(`${BASE}.form.add`)}</Button>
 </div>
 </form>
 </div>
 <div className="space-y-3 border-t border-[var(--shell-border-subtle)] pt-4 first:border-t-0 first:pt-0">
 <div className="text-sm font-medium mb-2">{t(`${BASE}.form.existingEntries`)}</div>
 <div className="space-y-2">
 {data.employments.length === 0 ? <div className="text-sm text-muted-foreground">{t(`${BASE}.form.noEntries`)}</div> : null}
 {data.employments.map((e) => (
 <div key={e.id} className="rounded-[5px] border border-[var(--shell-border-subtle)] px-3 py-2 text-sm">
 {editingEmploymentId === e.id ? (
 <form action={updateEmployment} className="space-y-3">
 <input type="hidden" name="_employee_id" value={emp.id} />
 <input type="hidden" name="_employment_id" value={e.id} />
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.validFromRequired`)}</div>
 <DatePicker className="w-full" name="valid_from" defaultValue={e.valid_from ?? ""} required />
 </label>
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.validTo`)}</div>
 <DatePicker name="valid_to" defaultValue={e.valid_to ?? ""} className="w-full" />
 </label>
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.contractType`)}</div>
 <NativeSelect name="employment_kind" defaultValue={e.employment_kind ?? "FULL_TIME"} className="w-full">
 <option value="FULL_TIME">{t(`${BASE}.employmentKind.FULL_TIME`)}</option>
 <option value="PART_TIME">{t(`${BASE}.employmentKind.PART_TIME`)}</option>
 <option value="MINIJOB">{t(`${BASE}.employmentKind.MINIJOB`)}</option>
 <option value="WORK_STUDENT">{t(`${BASE}.employmentKind.WORK_STUDENT`)}</option>
 <option value="APPRENTICE">{t(`${BASE}.employmentKind.APPRENTICE`)}</option>
 <option value="INTERNSHIP">{t(`${BASE}.employmentKind.INTERNSHIP`)}</option>
 <option value="TEMP_WORKER">{t(`${BASE}.employmentKind.TEMP_WORKER`)}</option>
 </NativeSelect>
 </label>
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.weeklyHours`)}</div>
 <Input name="weekly_hours" type="number" step="0.5" defaultValue={e.weekly_hours ?? ""} className="w-full"  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.employer`)}</div>
 <NativeSelect name="legal_entity_id" defaultValue={e.legal_entity_id ?? ""} className="w-full">
 <option value="">{t(`${BASE}.form.noEmployer`)}</option>
 {data.legalEntities.map((le) => (
 <option key={le.id} value={le.id}>{le.name} ({le.country})</option>
 ))}
 </NativeSelect>
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.payType`)}</div>
 <NativeSelect name="pay_type" defaultValue={e.pay_type ?? ""} className="w-full">
 <option value="">—</option>
 <option value="SALARY">{t(`${BASE}.payType.SALARY`)}</option>
 <option value="HOURLY">{t(`${BASE}.payType.HOURLY`)}</option>
 <option value="TRAINING">{t(`${BASE}.payType.TRAINING`)}</option>
 <option value="UNPAID">{t(`${BASE}.payType.UNPAID`)}</option>
 </NativeSelect>
 </label>
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.salaryMonthly`)}</div>
 <Input name="monthly_salary" type="number" step="0.01" defaultValue={e.monthly_salary ?? ""} className="w-full"  />
 </label>
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.hourlyRate`)}</div>
 <Input name="hourly_rate" type="number" step="0.01" defaultValue={e.hourly_rate ?? ""} className="w-full"  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
 <label className="text-xs flex items-center gap-2">
 <input type="checkbox" name="is_limited_term" defaultChecked={e.is_limited_term ?? false} className="size-4 rounded-[5px] border border-input" />
 <span>{t(`${BASE}.form.limitedTerm`)}</span>
 </label>
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.contractEnd`)}</div>
 <DatePicker name="contract_end_date" defaultValue={e.contract_end_date ?? ""} className="w-full" />
 </label>
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.terminationReason`)}</div>
 <Input name="contract_end_reason" defaultValue={e.contract_end_reason ?? ""} className="w-full"  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.department`)}</div>
 <NativeSelect name="department_id" defaultValue={e.department_id ?? ""} className="w-full">
 <option value="">—</option>
 {data.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
 </NativeSelect>
 </label>
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.location`)}</div>
 <NativeSelect name="location_id" defaultValue={e.location_id ?? ""} className="w-full">
 <option value="">—</option>
 {data.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
 </NativeSelect>
 </label>
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.jobTitle`)}</div>
 <Input name="job_title" defaultValue={e.job_title ?? ""} className="w-full"  />
 </label>
 </div>
 <label className="text-xs block">
 <div className="mb-1">{t(`${BASE}.form.note`)}</div>
 <Input name="note" defaultValue={e.note ?? ""} className="w-full"  />
 </label>
 <div className="flex gap-2">
 <Button variant="default" size="sm" className="border" type="submit">{t(`${BASE}.form.save`)}</Button>
 <Button variant="outline" size="sm" type="button" onClick={() => setEditingEmploymentId(null)}>{t(`${BASE}.form.cancel`)}</Button>
 </div>
 </form>
 ) : (
 <div className="flex items-start justify-between gap-2">
 <div>
 <div className="font-medium">
 {e.valid_from}{e.valid_to ? ` → ${e.valid_to}` : ` → ${t(`${BASE}.form.ongoing`)}`} • {
 e.employment_kind ? t(`${BASE}.employmentKind.${e.employment_kind}` as const) : e.employment_kind
 }
 {e.is_limited_term && ` (${t(`${BASE}.form.limitedTerm`).toLowerCase()})`}
 </div>
 <div className="text-[var(--shell-text-secondary)]">
 {e.weekly_hours ? `${e.weekly_hours}h/Woche` : ""}
 {e.pay_type && ` • ${t(`${BASE}.payType.${e.pay_type}` as const)}`}
 {e.monthly_salary ? ` (${fmt.currency(Math.round(Number(e.monthly_salary) * 100))} / ${t(`${BASE}.sections.eurPerMonth`)})` : ""}
 {e.hourly_rate ? ` (${fmt.currency(Math.round(Number(e.hourly_rate) * 100))}/h)` : ""}
 {e.job_title ? ` • ${e.job_title}` : ""}
 </div>
 {e.note ? <div className="text-[var(--shell-text-secondary)] text-xs mt-1">{e.note}</div> : null}
 </div>
 {data.canEdit ? (
 <div className="flex gap-1">
 <Button variant="outline" size="sm" type="button" onClick={() => setEditingEmploymentId(e.id)}
 className="rounded-[5px] border border-[var(--shell-border-strong)] px-2 py-1 text-xs hover:bg-[var(--shell-muted-bg)]"
 >
 {t(`${BASE}.form.edit`)}
 </Button>
 <form action={deleteEmployment}>
 <input type="hidden" name="_employee_id" value={emp.id} />
 <input type="hidden" name="_employment_id" value={e.id} />
 <Button variant="destructive" size="sm" className="border border-[var(--status-bad-border)] text-[var(--status-bad-fg)] hover:bg-[var(--status-bad-bg)]" type="submit" onClick={(ev) => {
 if (!confirm(t(`${BASE}.confirm.deleteEmployment`, { validFrom: e.valid_from ?? "" }))) {
 ev.preventDefault();
 }
 }}
 >
 {t(`${BASE}.form.delete`)}
 </Button>
 </form>
 </div>
 ) : null}
 </div>
 )}
 </div>
 ))}
 </div>
 <div className="mt-2 text-xs text-[var(--shell-text-muted)]">
 {t(`${BASE}.form.employmentHistoryHint`)}
 </div>
 </div>
 </div>
 ) : null}
 {tab === "documents" ? (
 <div className="space-y-4">
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)]/40 px-3 py-2.5">
 <div className="flex flex-wrap items-start justify-between gap-3">
 <div className="min-w-0 space-y-1">
 <div className="text-sm font-medium">{t(`${BASE}.form.employeeFolderTitle`)}</div>
 <p className="text-xs text-muted-foreground">{t(`${BASE}.form.employeeFolderHint`)}</p>
 <p className="font-mono text-xs text-muted-foreground truncate" title={data.employeeStorageFolder}>
 {data.employeeStorageFolder}
 </p>
 </div>
 {data.employeeFilesHref ? (
 <Link href={data.employeeFilesHref} className="ui-link text-sm whitespace-nowrap shrink-0">
 {t("files.openInFiles")}
 </Link>
 ) : null}
 </div>
 </div>
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3 space-y-3">
 <div className="text-sm font-medium">{t(`${BASE}.form.newDocument`)}</div>
 <form action={addDocument} className="grid grid-cols-1 gap-3">
 <input type="hidden" name="_employee_id" value={emp.id} />
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.category`)}</div>
 <NativeSelect name="category" defaultValue="GENERAL" className="w-full" disabled={!data.canEdit}>
 {EMPLOYEE_DOCUMENT_CATEGORIES.map((category) => (
 <option key={category} value={category}>
 {t(employeeDocumentCategoryI18nKey(category))}
 </option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm md:col-span-2">
 <div className="mb-1">{t(`${BASE}.form.titleRequired`)}</div>
 <Input name="title" className="w-full" required disabled={!data.canEdit} />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.issuer`)}</div>
 <Input name="issuer" className="w-full" disabled={!data.canEdit} />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.issuedAt`)}</div>
 <DatePicker className="w-full" name="issued_at" disabled={!data.canEdit} />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.expiresAt`)}</div>
 <DatePicker className="w-full" name="expires_at" disabled={!data.canEdit} />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm flex items-center gap-2 sm:pt-6">
 <input type="checkbox" name="is_private" defaultChecked={false} disabled={!data.canEdit} className="size-4 rounded-[5px] border border-input" />
 <span>{t(`${BASE}.form.isPrivate`)}</span>
 </label>
 <label className="text-sm sm:col-span-1">
 <div className="mb-1">{t(`${BASE}.form.note`)}</div>
 <Input name="note" className="w-full" disabled={!data.canEdit} />
 </label>
 </div>
 <div>
 <Button variant="outline" size="sm" disabled={!data.canEdit} type="submit">{t(`${BASE}.form.add`)}</Button>
 </div>
 </form>
 </div>
 {data.canEdit ? <TimesheetUploadPanel employeeId={emp.id} /> : null}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3">
 <div className="text-sm font-medium mb-2">{t(`${BASE}.form.documentsInFolder`)}</div>
 <div className="space-y-2">
 {data.documents.length === 0 ? <div className="text-sm text-[var(--shell-text-secondary)]">{t(`${BASE}.form.noDocuments`)}</div> : null}
 {data.documents.map((d) => {
 const status = getDocumentStatus(d.expires_at);
 return (
 <div key={d.id} className="rounded-[5px] border px-3 py-2 text-sm">
 {editingDocumentId === d.id ? (
 <form action={updateDocument} className="space-y-3">
 <input type="hidden" name="_employee_id" value={emp.id} />
 <input type="hidden" name="_document_id" value={d.id} />
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.category`)}</div>
 <NativeSelect name="category" defaultValue={d.category} className="w-full">
 {EMPLOYEE_DOCUMENT_CATEGORIES.map((category) => (
 <option key={category} value={category}>
 {t(employeeDocumentCategoryI18nKey(category))}
 </option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-xs sm:col-span-2">
 <div className="mb-1">{t(`${BASE}.form.titleRequired`)}</div>
 <Input name="title" defaultValue={d.title} className="w-full" required  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.issuer`)}</div>
 <Input name="issuer" defaultValue={d.issuer ?? ""} className="w-full"  />
 </label>
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.issuedAt`)}</div>
 <DatePicker name="issued_at" defaultValue={d.issued_at ?? ""} className="w-full" />
 </label>
 <label className="text-xs">
 <div className="mb-1">{t(`${BASE}.form.expiresAt`)}</div>
 <DatePicker name="expires_at" defaultValue={d.expires_at ?? ""} className="w-full" />
 </label>
 </div>
 <label className="text-xs flex items-center gap-2">
 <input type="checkbox" name="is_private" defaultChecked={d.is_private} className="size-4 rounded-[5px] border border-input" />
 <span>{t(`${BASE}.form.privateLabel`)}</span>
 </label>
 <label className="text-xs block">
 <div className="mb-1">{t(`${BASE}.form.note`)}</div>
 <Input name="note" defaultValue={d.note ?? ""} className="w-full"  />
 </label>
 <div className="flex gap-2">
 <Button variant="default" size="sm" className="border" type="submit">{t(`${BASE}.form.save`)}</Button>
 <Button variant="outline" size="sm" type="button" onClick={() => setEditingDocumentId(null)} className="rounded-[5px] border px-3 py-1 text-xs">{t(`${BASE}.form.cancel`)}</Button>
 </div>
 </form>
 ) : (
 <div className="flex items-start justify-between gap-2">
 <div className="flex-1">
 <div className="font-medium flex items-center gap-2 flex-wrap">
 <span>[{t(employeeDocumentCategoryI18nKey(d.category))}] {d.title}</span>
 {d.is_private ? <span className="ui-status ui-status--neutral">{t(`${BASE}.form.privateLabel`)}</span> : null}
 {status ? <span className={`rounded px-1.5 py-0.5 text-xs ${status.color}`}>{status.label}</span> : null}
 </div>
 <div className="text-[var(--shell-text-secondary)]">
 {d.issuer ? `${t(`${BASE}.form.issuer`)}: ${d.issuer} • ` : ""}
 {d.issued_at ? `${t(`${BASE}.form.issuedAt`)}: ${d.issued_at} • ` : ""}
 {d.expires_at ? `${t(`${BASE}.form.expiresAt`)}: ${d.expires_at}` : ""}
 </div>
 {d.note ? <div className="text-[var(--shell-text-secondary)] text-xs mt-1">{d.note}</div> : null}
 {/* File upload / status section */}
 <div className="mt-2 flex items-center gap-3">
 {d.file_path ? (
 <span className="inline-flex items-center gap-2">
 <span className="ui-status ui-status--ok">
 {t(`${BASE}.form.fileUploaded`)}
 </span>
 <button
 type="button"
 className="text-xs ui-link"
 onClick={() => {
  const fileName = hrDocumentPreviewFileName(d.title, d.file_path);
  const href = `${Routes.hr.employee(emp.id)}/file?documentId=${encodeURIComponent(d.id)}`;
  openFile({ fileName, previewHref: href, downloadHref: href });
 }}
 >
 {t("office.open")}
 </button>
 </span>
 ) : (
 <span className="text-xs text-[var(--shell-text-muted)]">{t(`${BASE}.form.noFile`)}</span>
 )}
 {data.canEdit && (
 <label className="text-xs ui-link cursor-pointer">
 {d.file_path ? t(`${BASE}.form.replace`) : t(`${BASE}.form.uploadFile`)}
 <input
 type="file"
 className="hidden"
 accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
 onChange={(e) => {
 const file = e.target.files?.[0];
 if (file) handleFileUpload(file, d.id);
 }}
 disabled={uploadingDocId === d.id}
 />
 </label>
 )}
 {uploadStatus[d.id] === "uploading" && (
 <span className="text-xs text-[var(--shell-text-muted)]">{t(`${BASE}.form.uploading`)}</span>
 )}
 {uploadStatus[d.id] === "success" && (
 <span className="text-xs text-[var(--status-ok-fg)]">{t(`${BASE}.form.success`)}</span>
 )}
 {uploadStatus[d.id] === "error" && (
 <span className="text-xs text-[var(--status-bad-fg)]">{t(`${BASE}.form.error`)}</span>
 )}
 </div>
 </div>
 {data.canEdit ? (
 <div className="flex gap-1">
 <Button variant="outline" size="sm" type="button" onClick={() => setEditingDocumentId(d.id)}
 className="rounded-[5px] border border-[var(--shell-border-strong)] px-2 py-1 text-xs hover:bg-[var(--shell-muted-bg)]"
 >
 {t(`${BASE}.form.edit`)}
 </Button>
 <form action={deleteDocument}>
 <input type="hidden" name="_employee_id" value={emp.id} />
 <input type="hidden" name="_document_id" value={d.id} />
 <Button variant="destructive" size="sm" className="border border-[var(--status-bad-border)] text-[var(--status-bad-fg)] hover:bg-[var(--status-bad-bg)]" type="submit" onClick={(e) => {
 if (!confirm(t(`${BASE}.confirm.deleteDocument`, { title: d.title }))) {
 e.preventDefault();
 }
 }}
 >
 {t(`${BASE}.form.delete`)}
 </Button>
 </form>
 </div>
 ) : null}
 </div>
 )}
 </div>
 );
 })}
 </div>
 </div>
 </div>
 ) : null}
 {tab === "roles" ? (
 <div className="space-y-2">
 <div className="text-sm">{t(`${BASE}.form.employeeHasLogin`)} <span className="font-medium">{emp.has_login ? t("common.yes") : t("common.no")}</span></div>
 <div className="text-sm">{t(`${BASE}.form.employeeUserId`)} <span className="font-mono">{emp.user_id ?? "—"}</span></div>
 <div className="text-sm">{t(`${BASE}.form.myRoles`)} {data.myRoles.join(", ") || "(none)"}</div>
 <div className="text-xs text-[var(--shell-text-secondary)]">{t(`${BASE}.form.rolesAssignVia`)}</div>
 </div>
 ) : null}
 {tab === "custom" ? (
 <CustomFieldsSection
 employeeId={emp.id}
 customFields={data.customFields}
 customFieldValues={data.customFieldValues}
 canEdit={data.canEdit}
 />
 ) : null}
 {tab === "pay" ? (
 <div className="space-y-6">
 {/* Current Effective Values */}
 {data.effectivePayValues ? (
 <div className="rounded-[5px] border bg-[var(--status-ok-bg)] border-[var(--status-ok-border)] p-4">
 <div className="flex items-center justify-between mb-3">
 <div className="font-medium text-[var(--status-ok-fg)]">{t(`${BASE}.sections.currentTariffValues`, { date: data.effectivePayValues.effective_from })}</div>
 <span className="ui-status ui-status--ok">{data.effectivePayValues.version_name}</span>
 </div>
 <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
 <div>
 <div className="text-[var(--shell-text-secondary)]">{t(`${BASE}.sections.payGrade`)}</div>
 <div className="font-medium">{data.effectivePayValues.pay_grade_code} ({data.effectivePayValues.pay_grade_name})</div>
 </div>
 <div>
 <div className="text-[var(--shell-text-secondary)]">{t(`${BASE}.sections.level`)}</div>
 <div className="font-medium">{data.effectivePayValues.experience_level}</div>
 </div>
 <div>
 <div className="text-[var(--shell-text-secondary)]">{t(`${BASE}.sections.baseSalaryMonth`)}</div>
 <div className="font-medium">{data.effectivePayValues.base_salary_monthly ? fmt.currency(Math.round(data.effectivePayValues.base_salary_monthly * 100)) : "—"}</div>
 </div>
 <div>
 <div className="text-[var(--shell-text-secondary)]">{t(`${BASE}.form.weeklyHours`)}</div>
 <div className="font-medium">{data.effectivePayValues.weekly_hours} Std.</div>
 </div>
 <div>
 <div className="text-[var(--shell-text-secondary)]">{t(`${BASE}.sections.vacationDays`)}</div>
 <div className="font-medium">{data.effectivePayValues.vacation_days_base}</div>
 </div>
 <div>
 <div className="text-[var(--shell-text-secondary)]">{t(`${BASE}.sections.overtimeSurcharge`)}</div>
 <div className="font-medium">{data.effectivePayValues.overtime_surcharge_percent}%</div>
 </div>
 <div>
 <div className="text-[var(--shell-text-secondary)]">{t(`${BASE}.sections.nightSurcharge`)}</div>
 <div className="font-medium">{data.effectivePayValues.night_surcharge_percent}%</div>
 </div>
 <div>
 <div className="text-[var(--shell-text-secondary)]">{t(`${BASE}.sections.christmasBonus`)}</div>
 <div className="font-medium">{data.effectivePayValues.christmas_bonus_months > 0 ? `${data.effectivePayValues.christmas_bonus_months} Monatsgehälter` : "—"}</div>
 </div>
 </div>
 </div>
 ) : (
 <div className="rounded-[5px] border bg-[var(--status-warn-bg)] border-[var(--status-warn-border)] p-4 text-sm text-[var(--status-warn-fg)]">
 {t(`${BASE}.sections.noPayGradeAssignment`)}
 </div>
 )}
 <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
 {/* Pension Section */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-4">
 <div className="text-sm font-medium mb-3">{t(`${BASE}.sections.pension`)}</div>
 <form
 action={async (formData: FormData) => {
 const participation = formData.has("pension_participation");
 const contribution = parseFloat(formData.get("pension_employee_contribution") as string) || 0;
 const response = await fetch(`/dashboard/hr/hr-core-employees/${emp.id}/pension`, {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({ pension_participation: participation, pension_employee_contribution: contribution }),
 });
 if (response.ok) {
 window.location.assign(employeeDetailHref(emp.id, tab));
 }
 }}
 className="space-y-4"
 >
 <div className="flex flex-col gap-3">
 <label className="text-sm flex items-center gap-2">
 <input
 type="checkbox"
 name="pension_participation"
 defaultChecked={emp.pension_participation}
 disabled={!data.canEdit}
 className="rounded"
 />
 <span className="font-medium">{t(`${BASE}.sections.pensionParticipates`)}</span>
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.employerContribution`)}</div>
 <div className="text-[var(--shell-text-secondary)]">
 {data.effectivePayValues?.base_salary_monthly && emp.pension_participation
 ? t(`${BASE}.sections.accordingToTariff`)
 : "—"}
 </div>
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.employeeContribution`)}</div>
 <Input
 type="number"
 name="pension_employee_contribution"
 step="0.01"
 min="0"
 defaultValue={emp.pension_employee_contribution ?? 0}
 disabled={!data.canEdit}
 className="w-full"
 />
 <span className="mt-1 block text-xs text-muted-foreground">{t(`${BASE}.sections.eurPerMonth`)}</span>
 </label>
 </div>
 {data.canEdit && (
 <Button variant="default" size="sm" type="submit">
 {t(`${BASE}.form.savePension`)}
 </Button>
 )}
 </form>
 </div>
 {/* VWL Section */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-4">
 <div className="text-sm font-medium mb-3">{t(`${BASE}.sections.vwl`)}</div>
 <form
 action={async (formData: FormData) => {
 const vwl_participation = formData.has("vwl_participation");
 const vwl_employer_amount = parseFloat(formData.get("vwl_employer_amount") as string) || 0;
 const vwl_employee_amount = parseFloat(formData.get("vwl_employee_amount") as string) || 0;
 const vwl_contract_number = formData.get("vwl_contract_number") as string || null;
 const vwl_bank_name = formData.get("vwl_bank_name") as string || null;
 const response = await fetch(`/dashboard/hr/hr-core-employees/${emp.id}/benefits`, {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({
 vwl_participation, vwl_employer_amount, vwl_employee_amount,
 vwl_contract_number, vwl_bank_name
 }),
 });
 if (response.ok) {
 window.location.assign(employeeDetailHref(emp.id, tab));
 }
 }}
 className="space-y-4"
 >
 <div className="flex flex-col gap-3">
 <label className="text-sm flex items-center gap-2">
 <input
 type="checkbox"
 name="vwl_participation"
 defaultChecked={emp.vwl_participation}
 disabled={!data.canEdit}
 className="rounded"
 />
 <span className="font-medium">{t(`${BASE}.sections.vwlActive`)}</span>
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.vwlEmployerAmount`)}</div>
 <Input
 type="number"
 name="vwl_employer_amount"
 step="0.01"
 min="0"
 defaultValue={emp.vwl_employer_amount ?? 0}
 disabled={!data.canEdit}
 className="w-full"
 />
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.vwlEmployeeAmount`)}</div>
 <Input
 type="number"
 name="vwl_employee_amount"
 step="0.01"
 min="0"
 defaultValue={emp.vwl_employee_amount ?? 0}
 disabled={!data.canEdit}
 className="w-full"
 />
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.contractNumber`)}</div>
 <Input
 type="text"
 name="vwl_contract_number"
 defaultValue={emp.vwl_contract_number ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder={t(`${BASE}.sections.vwlContractPlaceholder`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.savingsBank`)}</div>
 <Input
 type="text"
 name="vwl_bank_name"
 defaultValue={emp.vwl_bank_name ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder={t(`${BASE}.sections.bankPlaceholder`)}
  />
 </label>
 </div>
 {data.canEdit && (
 <Button variant="default" size="sm" type="submit">
 {t(`${BASE}.form.saveVwl`)}
 </Button>
 )}
 </form>
 </div>
 {/* Company Car Section */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-4">
 <div className="text-sm font-medium mb-3">{t(`${BASE}.sections.companyCar`)}</div>
 <form
 action={async (formData: FormData) => {
 const company_car = formData.has("company_car");
 const company_car_type = formData.get("company_car_type") as string || null;
 const company_car_license_plate = formData.get("company_car_license_plate") as string || null;
 const company_car_taxation_method = formData.get("company_car_taxation_method") as string || null;
 const company_car_list_price = parseFloat(formData.get("company_car_list_price") as string) || null;
 const company_car_distance_km = parseInt(formData.get("company_car_distance_km") as string) || null;
 const response = await fetch(`/dashboard/hr/hr-core-employees/${emp.id}/benefits`, {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({
 company_car, company_car_type, company_car_license_plate,
 company_car_taxation_method, company_car_list_price, company_car_distance_km
 }),
 });
 if (response.ok) {
 window.location.assign(employeeDetailHref(emp.id, tab));
 }
 }}
 className="space-y-4"
 >
 <div className="flex flex-col gap-3">
 <label className="text-sm flex items-center gap-2">
 <input
 type="checkbox"
 name="company_car"
 defaultChecked={emp.company_car}
 disabled={!data.canEdit}
 className="rounded"
 />
 <span className="font-medium">{t(`${BASE}.sections.hasCompanyCar`)}</span>
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.vehicle`)}</div>
 <Input
 type="text"
 name="company_car_type"
 defaultValue={emp.company_car_type ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder={t(`${BASE}.sections.vehiclePlaceholder`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.licensePlate`)}</div>
 <Input
 type="text"
 name="company_car_license_plate"
 defaultValue={emp.company_car_license_plate ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder={t(`${BASE}.sections.licensePlatePlaceholder`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.taxationMethod`)}</div>
 <NativeSelect
 name="company_car_taxation_method"
 defaultValue={emp.company_car_taxation_method ?? ""}
 disabled={!data.canEdit}
 className="w-full"
 >
 <option value="">{t(`${BASE}.sections.taxationNone`)}</option>
 <option value="1_PERCENT">{t(`${BASE}.sections.taxation1Percent`)}</option>
 <option value="LOGBOOK">{t(`${BASE}.sections.taxationLogbook`)}</option>
 </NativeSelect>
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.listPriceEur`)}</div>
 <Input
 type="number"
 name="company_car_list_price"
 step="0.01"
 min="0"
 defaultValue={emp.company_car_list_price ?? ""}
 disabled={!data.canEdit}
 className="w-full"
 placeholder={t(`${BASE}.sections.listPricePlaceholder`)}
  />
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.distanceKm`)}</div>
 <Input
 type="number"
 name="company_car_distance_km"
 min="0"
 defaultValue={emp.company_car_distance_km ?? ""}
 disabled={!data.canEdit}
 className="w-full"
 placeholder={t(`${BASE}.sections.distancePlaceholder`)}
  />
 </label>
 </div>
 {data.canEdit && (
 <Button variant="default" size="sm" type="submit">
 {t(`${BASE}.form.saveCompanyCar`)}
 </Button>
 )}
 </form>
 </div>
 {/* Bank Account Section */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-4">
 <div className="text-sm font-medium mb-3">{t(`${BASE}.sections.bankAccount`)}</div>
 <form
 action={async (formData: FormData) => {
 const bank_iban = formData.get("bank_iban") as string || null;
 const bank_bic = formData.get("bank_bic") as string || null;
 const bank_name = formData.get("bank_name") as string || null;
 const bank_account_holder = formData.get("bank_account_holder") as string || null;
 const response = await fetch(`/dashboard/hr/hr-core-employees/${emp.id}/benefits`, {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({ bank_iban, bank_bic, bank_name, bank_account_holder }),
 });
 if (response.ok) {
 window.location.assign(employeeDetailHref(emp.id, tab));
 }
 }}
 className="space-y-4"
 >
 <div className="flex flex-col gap-3">
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.iban`)}</div>
 <Input
 type="text"
 name="bank_iban"
 defaultValue={emp.bank_iban ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder={t(`${BASE}.sections.ibanPlaceholder`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.bic`)}</div>
 <Input
 type="text"
 name="bank_bic"
 defaultValue={emp.bank_bic ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder={t(`${BASE}.sections.bicPlaceholder`)}
  />
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.bank`)}</div>
 <Input
 type="text"
 name="bank_name"
 defaultValue={emp.bank_name ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder={t(`${BASE}.sections.bankNamePlaceholder`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.accountHolder`)}</div>
 <Input
 type="text"
 name="bank_account_holder"
 defaultValue={emp.bank_account_holder ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder={t(`${BASE}.sections.accountHolderPlaceholder`)}
  />
 </label>
 </div>
 {data.canEdit && (
 <Button variant="default" size="sm" type="submit">
 {t(`${BASE}.form.saveBankAccount`)}
 </Button>
 )}
 </form>
 </div>
 {/* Social Security Section */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-4">
 <div className="text-sm font-medium mb-3">{t(`${BASE}.sections.socialSecurity`)}</div>
 <form
 action={async (formData: FormData) => {
 const social_security_number = formData.get("social_security_number") as string || null;
 const tax_id = formData.get("tax_id") as string || null;
 const tax_class = formData.get("tax_class") as string || null;
 const church_tax = formData.has("church_tax");
 const health_insurance_type = formData.get("health_insurance_type") as string || null;
 const health_insurance_name = formData.get("health_insurance_name") as string || null;
 const health_insurance_number = formData.get("health_insurance_number") as string || null;
 const children_count = parseInt(formData.get("children_count") as string) || 0;
 const response = await fetch(`/dashboard/hr/hr-core-employees/${emp.id}/benefits`, {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({
 social_security_number, tax_id, tax_class, church_tax,
 health_insurance_type, health_insurance_name, health_insurance_number, children_count
 }),
 });
 if (response.ok) {
 window.location.assign(employeeDetailHref(emp.id, tab));
 }
 }}
 className="space-y-4"
 >
 <div className="flex flex-col gap-3">
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.socialSecurityNumber`)}</div>
 <Input
 type="text"
 name="social_security_number"
 defaultValue={emp.social_security_number ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder={t(`${BASE}.sections.socialSecurityPlaceholder`)}
  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.taxId`)}</div>
 <Input
 type="text"
 name="tax_id"
 defaultValue={emp.tax_id ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder="12345678901"
  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.taxClass`)}</div>
 <NativeSelect
 name="tax_class"
 defaultValue={emp.tax_class ?? ""}
 disabled={!data.canEdit}
 className="w-full"
 >
 <option value="">—</option>
 <option value="I">{t(`${BASE}.form.taxClassI`)}</option>
 <option value="II">{t(`${BASE}.form.taxClassII`)}</option>
 <option value="III">{t(`${BASE}.form.taxClassIII`)}</option>
 <option value="IV">{t(`${BASE}.form.taxClassIV`)}</option>
 <option value="V">{t(`${BASE}.form.taxClassV`)}</option>
 <option value="VI">{t(`${BASE}.form.taxClassVI`)}</option>
 </NativeSelect>
 </label>
 <label className="text-sm flex items-center gap-2">
 <input
 type="checkbox"
 name="church_tax"
 defaultChecked={emp.church_tax}
 disabled={!data.canEdit}
 className="rounded"
 />
 <span className="font-medium">{t(`${BASE}.sections.churchTax`)}</span>
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.childrenAllowances`)}</div>
 <Input
 type="number"
 name="children_count"
 min="0"
 step="0.5"
 defaultValue={emp.children_count ?? 0}
 disabled={!data.canEdit}
 className="w-full"
  />
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.healthInsuranceType`)}</div>
 <NativeSelect
 name="health_insurance_type"
 defaultValue={emp.health_insurance_type ?? ""}
 disabled={!data.canEdit}
 className="w-full"
 >
 <option value="">—</option>
 <option value="STATUTORY">{t(`${BASE}.sections.statutory`)}</option>
 <option value="PRIVATE">{t(`${BASE}.sections.privateInsurance`)}</option>
 </NativeSelect>
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.healthInsurance`)}</div>
 <Input
 type="text"
 name="health_insurance_name"
 defaultValue={emp.health_insurance_name ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder="AOK, TK, Barmer..."
  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.memberNumber`)}</div>
 <Input
 type="text"
 name="health_insurance_number"
 defaultValue={emp.health_insurance_number ?? ""}
 disabled={!data.canEdit} className="w-full"
 placeholder="Krankenkassen-Mitgliedsnr."
  />
 </label>
 </div>
 {data.canEdit && (
 <Button variant="default" size="sm" type="submit">
 {t(`${BASE}.form.saveSocialSecurity`)}
 </Button>
 )}
 </form>
 </div>
 {/* Pay Grade Section */}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-4 space-y-4">
 <div className="text-sm font-medium">{t(`${BASE}.sections.payGradeHistory`)}</div>
 {data.payAssignments.length === 0 ? (
 <div className="text-sm text-[var(--shell-text-muted)] mb-3">{t(`${BASE}.sections.noAssignmentsYet`)}</div>
 ) : (
 <div className="overflow-x-auto mb-3">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-3 py-2 font-medium">{t(`${BASE}.sections.collectiveAgreement`)}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.sections.payGrade`)}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.sections.level`)}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.sections.validFrom`)}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.sections.validTo`)}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.sections.action`)}</th>
 </tr>
 </thead>
 <tbody className="divide-y">
 {data.payAssignments.map((pa) => (
 <tr key={pa.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
 <td className="px-3 py-2">{pa.pay_grade_definitions?.collective_agreements?.code || "—"}</td>
 <td className="px-3 py-2 font-medium">
 {pa.pay_grade_definitions?.code} – {pa.pay_grade_definitions?.name}
 </td>
 <td className="px-3 py-2">{pa.experience_level}</td>
 <td className="px-3 py-2">{pa.valid_from}</td>
 <td className="px-3 py-2">{pa.valid_to || t(`${BASE}.form.ongoing`)}</td>
 <td className="px-3 py-2">
 {data.canEdit && !pa.valid_to && (
 <form action={deletePayAssignment} className="inline">
 <input type="hidden" name="employee_id" value={emp.id} />
 <input type="hidden" name="assignment_id" value={pa.id} />
 <button
 type="submit"
 className="text-xs text-[var(--status-bad-fg)] hover:underline"
 onClick={(e) => { if (!confirm(t(`${BASE}.confirm.deletePayAssignment`))) e.preventDefault(); }}
 >
 {t(`${BASE}.form.delete`)}
 </button>
 </form>
 )}
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 )}
 {data.canEdit && data.payGradeDefinitions.length > 0 && (
 <div className="border-t border-[var(--shell-border-subtle)] pt-4 space-y-4">
 <div className="text-sm font-medium">{t(`${BASE}.sections.assignNewPayGrade`)}</div>
 <form action={addPayAssignment} className="space-y-4">
 <input type="hidden" name="employee_id" value={emp.id} />
 <div className="flex flex-col gap-3">
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.payGradeRequired`)}</div>
 <NativeSelect name="pay_grade_definition_id" required className="w-full">
 <option value="">{t(`${BASE}.sections.pleaseChoose`)}</option>
 {data.payGradeDefinitions.map((pg) => (
 <option key={pg.id} value={pg.id}>
 {pg.agreement_code}: {pg.code} – {pg.name}
 </option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.experienceLevel`)}</div>
 <Input type="number" name="experience_level" min="1" max="10" defaultValue="1" className="w-full"  />
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.validFromRequired`)}</div>
 <DatePicker className="w-full" name="valid_from" defaultValue={new Date().toISOString().slice(0, 10)} required />
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.validTo`)}</div>
 <DatePicker className="w-full" name="valid_to" />
 </label>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t(`${BASE}.sections.remark`)}</div>
 <Input type="text" name="notes" className="w-full" placeholder={t(`${BASE}.sections.remarkPlaceholder`)}  />
 </label>
 </div>
 <Button variant="default" size="sm" type="submit">
 {t(`${BASE}.form.saveAssignment`)}
 </Button>
 </form>
 </div>
 )}
 {data.payGradeDefinitions.length === 0 && (
 <div className="rounded-[5px] border bg-[var(--color-neutral-100)] p-4 text-sm text-[var(--shell-text-secondary)]">
 {t(`${BASE}.sections.noPayGradesConfigured`)}
 <a href={Routes.hr.tariffs} className="ui-link ml-1">{t(`${BASE}.sections.tariffManagement`)}</a>.
 </div>
 )}
 </div>
 </div>
 </div>
 ) : null}
 {tab === "history" ? (
 <div className="space-y-4">
 {data.changeLog.length === 0 ? (
 <div className="text-sm text-[var(--shell-text-secondary)]">{t(`${BASE}.sections.noChangesLogged`)}</div>
 ) : (
 <div className="overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-3 py-2 font-medium">{t(`${BASE}.sections.timestamp`)}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.sections.field`)}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.sections.old`)}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.sections.new`)}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.sections.changedBy`)}</th>
 </tr>
 </thead>
 <tbody>
 {data.changeLog.map((log) => {
 const fieldLabel = hrAuditFieldLabel(log.field_name, t);
 // Format timestamp
 const formattedDate = fmt.date(log.changed_at);
 const formattedTime = fmt.time(log.changed_at);
 return (
 <tr key={log.id} className="border-t hover:bg-[var(--shell-nav-hover-bg)]">
 <td className="px-3 py-2 whitespace-nowrap">
 <div>{formattedDate}</div>
 <div className="text-xs text-[var(--shell-text-muted)]">{formattedTime}</div>
 </td>
 <td className="px-3 py-2 font-medium">{fieldLabel}</td>
 <td className="px-3 py-2">
 {log.old_value ? (
 <span className="rounded bg-[var(--status-bad-bg)] px-1.5 py-0.5 text-[var(--status-bad-fg)]">{log.old_value}</span>
 ) : (
 <span className="text-[var(--shell-text-muted)]">—</span>
 )}
 </td>
 <td className="px-3 py-2">
 {log.new_value ? (
 <span className="rounded bg-[var(--status-ok-bg)] px-1.5 py-0.5 text-[var(--status-ok-fg)]">{log.new_value}</span>
 ) : (
 <span className="text-[var(--shell-text-muted)]">—</span>
 )}
 </td>
 <td className="px-3 py-2">
 {log.changed_by_name ?? (log.changed_by ? <span className="text-xs text-[var(--shell-text-muted)] font-mono">{log.changed_by.slice(0, 8)}...</span> : "—")}
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 )}
 <div className="text-xs text-[var(--shell-text-muted)]">
 {t(`${BASE}.sections.changeHistoryHint`)}
 </div>
 </div>
 ) : null}
 {/* =====================================================
 Assignments Tab (HR+) - Einsätze
 ===================================================== */}
 {tab === "assignments" ? (
 <div className="space-y-4">
 <p className="text-sm text-[var(--shell-text-secondary)]">
 {t(`${BASE}.sections.assignmentsDescription`)}
 </p>
 <div className="flex flex-wrap gap-2">
 <Link
 href={`${Routes.planning.person}/${emp.id}`}
 className={buttonClasses({ variant: "outline", size: "sm" })}
 >
 {t(`${BASE}.sections.openPlanningCalendar`)}
 </Link>
 <EmployeeMemberProjectsDialog projects={data.memberProjects} />
 </div>
 {/* New Assignment Form */}
 {data.canEdit && (
 <form action={addAssignment} className="space-y-3 border-t border-[var(--shell-border-subtle)] pt-4">
 <div className="text-xs font-semibold text-[var(--shell-text-secondary)] mb-2">{t(`${BASE}.sections.newAssignment`)}</div>
 <input type="hidden" name="_employee_id" value={emp.id} />
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.sections.validFromRequired`)}</div>
 <DatePicker className="w-full" name="valid_from" required />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.sections.validTo`)}</div>
 <DatePicker className="w-full" name="valid_to" />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.sections.assignmentType`)}</div>
 <NativeSelect name="assignment_type" className="w-full">
 <option value="INTERNAL">{t(`${BASE}.assignmentType.INTERNAL`)}</option>
 <option value="EXTERNAL">{t(`${BASE}.assignmentType.EXTERNAL`)}</option>
 <option value="CLIENT_SITE">{t(`${BASE}.assignmentType.CLIENT_SITE`)}</option>
 </NativeSelect>
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.department`)}</div>
 <NativeSelect name="department_id" className="w-full">
 <option value="">—</option>
 {data.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.location`)}</div>
 <NativeSelect name="location_id" className="w-full">
 <option value="">—</option>
 {data.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.sections.costCenter`)}</div>
 <NativeSelect name="cost_center_id" className="w-full">
 <option value="">—</option>
 {data.costCenters.map((c) => <option key={c.id} value={c.id}>{c.code ? `${c.code} - ` : ""}{c.name}</option>)}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.sections.project`)}</div>
 <NativeSelect name="project_id" className="w-full">
 <option value="">—</option>
 {data.projects.map((p) => <option key={p.id} value={p.id}>{formatProjectLabel(p)}</option>)}
 </NativeSelect>
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.form.manager`)}</div>
 <NativeSelect name="supervisor_id" className="w-full">
 <option value="">—</option>
 {data.managers.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.sections.jobRole`)}</div>
 <Input name="job_role" className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.sections.clientCompany`)}</div>
 <Input name="client_company_name" className="w-full" placeholder={t(`${BASE}.sections.clientCompanyPlaceholder`)}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.sections.clientLocation`)}</div>
 <Input name="client_location" className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.sections.clientContact`)}</div>
 <Input name="client_contact" className="w-full"  />
 </label>
 </div>
 <label className="text-sm block">
 <div className="mb-1">{t(`${BASE}.sections.notes`)}</div>
 <Textarea name="notes" className="w-full" rows={2} />
 </label>
 <div className="pt-3">
 <Button variant="default" size="sm" type="submit">
 {t(`${BASE}.form.saveAssignment`)}
 </Button>
 </div>
 </form>
 )}
 {/* List of Assignments */}
 <div className="space-y-3 border-t border-[var(--shell-border-subtle)] pt-4">
 {data.assignments.length === 0 ? (
 <div className="text-sm text-[var(--shell-text-secondary)]">{t(`${BASE}.sections.noAssignments`)}</div>
 ) : (
 data.assignments.map((a) => {
 const linkedProject = a.project_id
 ? data.projects.find((p) => p.id === a.project_id)
 : null;
 return (
 <div key={a.id} className="border-t border-[var(--shell-border-subtle)] pt-3 first:border-t-0 first:pt-0">
 <div className="flex items-start justify-between gap-2">
 <div>
 <div className="font-medium">
 {a.valid_from}{a.valid_to ? ` → ${a.valid_to}` : ` → ${t(`${BASE}.form.ongoing`)}`} • {
 a.assignment_type ? t(`${BASE}.assignmentType.${a.assignment_type}` as const) : a.assignment_type
 }
 <span className={`ml-2 px-2 py-0.5 rounded text-xs ${
 a.status === "ACTIVE" ? "ui-status ui-status--ok" :
 a.status === "COMPLETED" ? "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]" : "ui-status ui-status--bad"
 }`}>
 {a.status === "ACTIVE" ? t(`${BASE}.status.active`) : a.status === "COMPLETED" ? t(`${BASE}.status.completed`) : t(`${BASE}.status.cancelled`)}
 </span>
 </div>
 <div className="text-sm text-[var(--shell-text-secondary)]">
 {a.job_role && <span>{a.job_role}</span>}
 {linkedProject ? (
 <span>
 {a.job_role ? " • " : ""}
 {t(`${BASE}.sections.project`)}:{" "}
 <Link href={Routes.projects.project(linkedProject.id)} className="text-company-primary hover:underline">
 {formatProjectLabel(linkedProject)}
 </Link>
 </span>
 ) : null}
 {a.client_company_name && <span> • {t(`${BASE}.sections.clientCompany`)}: {a.client_company_name}</span>}
 {a.client_location && <span> ({a.client_location})</span>}
 </div>
 {a.notes && <div className="text-xs text-[var(--shell-text-secondary)] mt-1">{a.notes}</div>}
 </div>
 {data.canEdit && (
 <form action={deleteAssignment}>
 <input type="hidden" name="_employee_id" value={emp.id} />
 <input type="hidden" name="_assignment_id" value={a.id} />
 <Button variant="destructive" size="sm" className="border border-[var(--status-bad-border)] text-[var(--status-bad-fg)] hover:bg-[var(--status-bad-bg)]" type="submit" onClick={(e) => {
 if (!confirm(t(`${BASE}.confirm.deleteAssignment`))) e.preventDefault();
 }}
 >
 {t(`${BASE}.form.delete`)}
 </Button>
 </form>
 )}
 </div>
 </div>
 );
 })
 )}
 </div>
 {/* Type-specific data display */}
 {data.apprenticeData && (
 <div className="mt-6 p-4 rounded-[5px] border ui-surface-brand-tint">
 <div className="text-sm font-semibold text-company-primary mb-2">{t(`${BASE}.sections.apprenticeData`)}</div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
 <div><span className="font-medium">{t(`${BASE}.sections.trainingOccupation`)}</span> {data.apprenticeData.occupation_name}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.trainingYear`)}</span> {data.apprenticeData.current_training_year}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.vocationalSchool`)}</span> {data.apprenticeData.vocational_school_name || "—"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.schoolDays`)}</span> {data.apprenticeData.school_schedule || "—"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.trainingStart`)}</span> {data.apprenticeData.training_start_date}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.plannedEnd`)}</span> {data.apprenticeData.training_end_date || "—"}</div>
 {data.apprenticeData.intermediate_exam_date && (
 <div><span className="font-medium">{t(`${BASE}.sections.intermediateExam`)}</span> {data.apprenticeData.intermediate_exam_date} {data.apprenticeData.intermediate_exam_passed ? "✓" : ""}</div>
 )}
 {data.apprenticeData.final_exam_date && (
 <div><span className="font-medium">{t(`${BASE}.sections.finalExam`)}</span> {data.apprenticeData.final_exam_date} {data.apprenticeData.final_exam_passed ? `✓ (${data.apprenticeData.final_grade})` : ""}</div>
 )}
 </div>
 </div>
 )}
 {data.internshipData && (
 <div className="mt-6 p-4 rounded-[5px] border bg-[var(--theme-brand-callout-bg)]">
 <div className="text-sm font-semibold text-[var(--theme-ink)] mb-2">{t(`${BASE}.sections.internshipData`)}</div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
 <div><span className="font-medium">{t(`${BASE}.sections.type`)}</span> {
 data.internshipData.internship_type ? t(`${BASE}.internshipType.${data.internshipData.internship_type}` as const) : data.internshipData.internship_type
 }</div>
 <div><span className="font-medium">{t(`${BASE}.sections.institution`)}</span> {data.internshipData.institution_name || "—"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.studyProgram`)}</span> {data.internshipData.study_program || "—"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.semester`)}</span> {data.internshipData.semester || "—"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.paid`)}</span> {data.internshipData.is_paid ? `Ja (${fmt.currency(Math.round(Number(data.internshipData.monthly_compensation) * 100))} / ${t(`${BASE}.sections.eurPerMonth`)})` : "Nein"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.supervisor`)}</span> {data.internshipData.supervisor_name || "—"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.certificateIssued`)}</span> {data.internshipData.certificate_issued ? `Ja (${data.internshipData.certificate_issued_date})` : "Nein"}</div>
 </div>
 </div>
 )}
 {data.workStudentData && (
 <div className="mt-6 p-4 rounded-[5px] border bg-[var(--status-ok-bg)]">
 <div className="text-sm font-semibold text-[var(--status-ok-fg)] mb-2">{t(`${BASE}.sections.workStudentData`)}</div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
 <div><span className="font-medium">{t(`${BASE}.sections.university`)}</span> {data.workStudentData.university_name}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.studyProgram`)}</span> {data.workStudentData.study_program}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.semester`)}</span> {data.workStudentData.current_semester || "—"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.expectedGraduation`)}</span> {data.workStudentData.expected_graduation || "—"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.maxHoursLecture`)}</span> {data.workStudentData.max_hours_lecture_period}h/Woche</div>
 <div><span className="font-medium">{t(`${BASE}.sections.maxHoursBreak`)}</span> {data.workStudentData.max_hours_semester_break}h/Woche</div>
 <div><span className="font-medium">{t(`${BASE}.sections.enrollmentValidUntil`)}</span> {data.workStudentData.enrollment_valid_until || "—"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.currentPeriod`)}</span> {data.workStudentData.current_period_type === "LECTURE" ? t(`${BASE}.sections.lecturePeriod`) : t(`${BASE}.sections.semesterBreak`)}</div>
 </div>
 </div>
 )}
 {data.tempWorkerData && (
 <div className="mt-6 p-4 rounded-[5px] border bg-[var(--status-warn-bg)]">
 <div className="text-sm font-semibold text-[var(--status-warn-fg)] mb-2">{t(`${BASE}.sections.tempWorkerData`)}</div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
 <div><span className="font-medium">{t(`${BASE}.sections.staffingAgency`)}</span> {data.tempWorkerData.staffing_agency_name}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.contractNumber`)}</span> {data.tempWorkerData.staffing_agency_contract_number || "—"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.assignmentContractStart`)}</span> {data.tempWorkerData.assignment_contract_start}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.assignmentContractEnd`)}</span> {data.tempWorkerData.assignment_contract_end || "—"}</div>
 <div><span className="font-medium">{t(`${BASE}.sections.maxAssignmentMonths`)}</span> {data.tempWorkerData.max_assignment_months} Monate</div>
 <div><span className="font-medium">{t(`${BASE}.sections.equalPayFrom`)}</span> {data.tempWorkerData.equal_pay_date || "—"} {data.tempWorkerData.equal_pay_active ? "(aktiv)" : ""}</div>
 {data.tempWorkerData.industry_surcharge_percent && (
 <div><span className="font-medium">{t(`${BASE}.sections.industrySurcharge`)}</span> {data.tempWorkerData.industry_surcharge_percent}%</div>
 )}
 </div>
 </div>
 )}
 {data.minijobTracking && (
 <div className="mt-6 p-4 rounded-[5px] border bg-[var(--status-warn-bg)]">
 <div className="text-sm font-semibold text-[var(--status-warn-fg)] mb-2">{t(`${BASE}.form.minijobMonitoring`, { month: data.minijobTracking.year_month })}</div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-sm">
 <div>
 <span className="font-medium">{t(`${BASE}.sections.hours`)}</span> {data.minijobTracking.actual_hours} / {data.minijobTracking.planned_hours} geplant
 </div>
 <div>
 <span className="font-medium">{t(`${BASE}.sections.earnings`)}</span> {fmt.currency(Math.round(data.minijobTracking.actual_earnings * 100))} / {fmt.currency(Math.round(data.minijobTracking.monthly_limit * 100))} Limit
 </div>
 <div>
 <span className="font-medium">{t("common.status")}:</span>{" "}
 <span className={`px-2 py-0.5 rounded text-xs ${
 data.minijobTracking.status === "OK" ? "ui-status ui-status--ok" :
 data.minijobTracking.status === "WARNING" ? "ui-status ui-status--warn" :
 "ui-status ui-status--bad"
 }`}>
 {data.minijobTracking.status}
 </span>
 </div>
 <div><span className="font-medium">{t(`${BASE}.sections.ytdEarnings`)}</span> {fmt.currency(Math.round(data.minijobTracking.ytd_earnings * 100))}</div>
 {data.minijobTracking.is_over_limit && (
 <div className="text-[var(--status-bad-fg)] font-medium">{t(`${BASE}.form.overage`)}: {fmt.currency(Math.round(data.minijobTracking.overage_amount * 100))}</div>
 )}
 </div>
 </div>
 )}
 </div>
 ) : null}
 <FilesPreviewDialog
  fileName={target?.fileName ?? null}
  sizeBytes={target?.sizeBytes}
  previewHref={target?.previewHref ?? ""}
  downloadHref={target?.downloadHref ?? ""}
  onClose={close}
 />
 </div>
 );
}
