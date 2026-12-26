"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import type { EmployeeDetailPayload } from "./types";
import CustomFieldsSection from "./CustomFieldsSection";
import { addDocument, addEmployment, updateEmployeeCore, upsertEmployeeProfile, upsertCustomFields } from "./actions";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { StickySectionAnchorNav } from "@/components/ui/sticky-section-anchor-nav";
type TabKey = "core" | "org" | "profile" | "employment" | "documents" | "roles" | "custom";
const VALID_TABS: TabKey[] = ["core", "org", "profile", "employment", "documents", "roles", "custom"];
function isValidTab(t: string | null): t is TabKey {
 return VALID_TABS.includes(t as TabKey);
}
const BASE = "dashboard.personnel.hrLegacy.employees.detail" as const;
export default function EmployeeDetailClient(props: { data: EmployeeDetailPayload }) {
 const { data } = props;
 const { t } = useI18n();
 const searchParams = useSearchParams();
 const urlTab = searchParams.get("tab");
 const urlOk = searchParams.get("ok");
 const urlError = searchParams.get("error");
 const initialTab: TabKey = isValidTab(urlTab) ? urlTab : "core";
 const [tab, setTab] = React.useState<TabKey>(initialTab);
 const [banner, setBanner] = React.useState<{ type: "ok" | "error"; msg: string } | null>(null);
 // Sync tab from URL when it changes
 React.useEffect(() => {
 if (isValidTab(urlTab) && urlTab !== tab) {
 setTab(urlTab);
 }
 }, [urlTab, tab]);
 // Show banner from URL params
 React.useEffect(() => {
 if (urlOk) {
 setBanner({ type: "ok", msg: t(`${BASE}.saved`) });
 const tid = setTimeout(() => setBanner(null), 4000);
 return () => clearTimeout(tid);
 } else if (urlError) {
 setBanner({ type: "error", msg: decodeURIComponent(urlError) });
 const tid = setTimeout(() => setBanner(null), 8000);
 return () => clearTimeout(tid);
 } else {
 setBanner(null);
 }
 }, [urlOk, urlError]);
 const emp = data.employee;
 const prof = data.profile;
 const fullName = `${emp.first_name} ${emp.last_name}`.trim();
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
 <div className="flex items-start justify-between gap-4">
 <div>
 <div className="text-sm text-[var(--shell-text-secondary)]">{t(`${BASE}.employeeLabel`)}</div>
 <div className="text-2xl font-semibold text-[var(--shell-text-primary)]">{fullName}</div>
 <div className="mt-1 text-sm text-[var(--shell-text-secondary)]">
 {emp.employee_number ? `#${emp.employee_number}` : null}
 {emp.code ? (emp.employee_number ? ` • ${emp.code}` : emp.code) : null}
 </div>
 </div>
 <div className="text-sm text-[var(--shell-text-secondary)]">
 <div>
 <span className="font-medium">{t(`${BASE}.status`)}</span> {emp.status}
 </div>
 <div>
 <span className="font-medium">{t(`${BASE}.active`)}</span> {emp.is_active ? t(`${BASE}.yes`) : t(`${BASE}.no`)}
 </div>
 </div>
 </div>
 <StickySectionAnchorNav
 sticky={false}
 ariaLabel={fullName}
 activeId={tab}
 onAnchorClick={(_event, id) => setTab(id as TabKey)}
 anchors={[
 { id: "core", label: t(`${BASE}.tabs.core`) },
 { id: "org", label: t(`${BASE}.tabs.org`) },
 { id: "profile", label: t(`${BASE}.tabs.profile`) },
 { id: "employment", label: t(`${BASE}.tabs.employment`) },
 { id: "documents", label: t(`${BASE}.tabs.documents`) },
 { id: "roles", label: t(`${BASE}.tabs.roles`) },
 { id: "custom", label: t(`${BASE}.tabs.custom`) },
 ]}
 />
 {!data.canEdit ? (
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3 text-sm">
 {t(`${BASE}.readOnly`, { roles: data.myRoles.join(", ") || "(none)" })}
 </div>
 ) : null}
 {tab === "core" ? (
 <section className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-sm font-semibold mb-3">{t(`${BASE}.core.sectionTitle`)}</div>
 <form action={(fd) => updateEmployeeCore(emp.id, fd)} className="grid grid-cols-1 gap-3">
 <input type="hidden" name="_tab" value="core" />
 <input type="hidden" name="department_id" defaultValue={emp.department_id ?? ""} />
 <input type="hidden" name="location_id" defaultValue={emp.location_id ?? ""} />
 <input type="hidden" name="manager_employee_id" defaultValue={emp.manager_employee_id ?? ""} />
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.core.firstName`)}</div>
 <Input name="first_name" defaultValue={emp.first_name} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.core.lastName`)}</div>
 <Input name="last_name" defaultValue={emp.last_name} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.core.employeeNumber`)}</div>
 <Input name="employee_number" defaultValue={emp.employee_number ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.core.code`)}</div>
 <Input name="code" defaultValue={emp.code ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.core.loginEmail`)}</div>
 <Input name="email" defaultValue={emp.email ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.core.workEmail`)}</div>
 <Input name="work_email" defaultValue={emp.work_email ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.core.phone`)}</div>
 <Input name="phone" defaultValue={emp.phone ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.core.jobTitle`)}</div>
 <Input name="job_title" defaultValue={emp.job_title ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.core.status`)}</div>
 <Input name="status" defaultValue={emp.status ?? "ACTIVE"} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm flex items-center gap-2 pt-6">
 <input type="checkbox" name="is_active" defaultChecked={emp.is_active} disabled={!data.canEdit}  className="size-4 rounded-[5px] border border-input" />
 <span>{t(`${BASE}.core.isActive`)}</span>
 </label>
 <div className="pt-6">
 <Button variant="outline" size="sm" disabled={!data.canEdit} type="submit">{t(`${BASE}.core.save`)}</Button>
 </div>
 </div>
 </form>
 </section>
 ) : null}
 {tab === "org" ? (
 <section className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-sm font-semibold mb-3">{t(`${BASE}.org.sectionTitle`)}</div>
 <form action={(fd) => updateEmployeeCore(emp.id, fd)} className="grid grid-cols-1 gap-3">
 <input type="hidden" name="_tab" value="org" />
 <input type="hidden" name="first_name" defaultValue={emp.first_name} />
 <input type="hidden" name="last_name" defaultValue={emp.last_name} />
 <input type="hidden" name="employee_number" defaultValue={emp.employee_number ?? ""} />
 <input type="hidden" name="code" defaultValue={emp.code ?? ""} />
 <input type="hidden" name="email" defaultValue={emp.email ?? ""} />
 <input type="hidden" name="work_email" defaultValue={emp.work_email ?? ""} />
 <input type="hidden" name="phone" defaultValue={emp.phone ?? ""} />
 <input type="hidden" name="job_title" defaultValue={emp.job_title ?? ""} />
 <input type="hidden" name="status" defaultValue={emp.status} />
 <input type="hidden" name="is_active" defaultValue={emp.is_active ? "1" : "0"} />
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.org.department`)}</div>
 <NativeSelect name="department_id" defaultValue={emp.department_id ?? ""} className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 {data.departments.map((d) => (
 <option key={d.id} value={d.id}>{d.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.org.location`)}</div>
 <NativeSelect name="location_id" defaultValue={emp.location_id ?? ""} className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 {data.locations.map((l) => (
 <option key={l.id} value={l.id}>{l.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.org.manager`)}</div>
 <NativeSelect name="manager_employee_id" defaultValue={emp.manager_employee_id ?? ""} className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 {data.managers.map((m) => (
 <option key={m.id} value={m.id}>{m.label}</option>
 ))}
 </NativeSelect>
 </label>
 </div>
 <div>
 <Button variant="outline" size="sm" disabled={!data.canEdit} type="submit">{t(`${BASE}.org.save`)}</Button>
 </div>
 </form>
 </section>
 ) : null}
 {tab === "profile" ? (
 <section className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
 <div className="text-sm font-semibold mb-3">{t(`${BASE}.profile.sectionTitle`)}</div>
 <form action={(fd) => upsertEmployeeProfile(emp.id, fd)} className="grid grid-cols-1 gap-3">
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.profile.privateEmail`)}</div>
 <Input name="private_email" defaultValue={prof?.private_email ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.profile.mobilePhone`)}</div>
 <Input name="mobile_phone" defaultValue={prof?.mobile_phone ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.profile.addressLine1`)}</div>
 <Input name="address_line1" defaultValue={prof?.address_line1 ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.profile.addressLine2`)}</div>
 <Input name="address_line2" defaultValue={prof?.address_line2 ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.profile.postalCode`)}</div>
 <Input name="postal_code" defaultValue={prof?.postal_code ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm sm:col-span-2">
 <div className="mb-1">{t(`${BASE}.profile.city`)}</div>
 <Input name="city" defaultValue={prof?.city ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.profile.countryCode`)}</div>
 <Input name="country_code" defaultValue={prof?.country_code ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.profile.preferredLanguage`)}</div>
 <Input name="preferred_language" defaultValue={prof?.preferred_language ?? ""} className="w-full" disabled={!data.canEdit}  />
 </label>
 <div className="pt-6">
 <Button variant="outline" size="sm" disabled={!data.canEdit} type="submit">{t(`${BASE}.profile.save`)}</Button>
 </div>
 </div>
 </form>
 </section>
 ) : null}
 {tab === "employment" ? (
 <section className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-4">
 <div className="text-sm font-semibold">{t(`${BASE}.employment.sectionTitle`)}</div>
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3">
 <div className="text-sm font-medium mb-2">{t(`${BASE}.employment.newEntry`)}</div>
 <form action={(fd) => addEmployment(emp.id, fd)} className="grid grid-cols-1 gap-3">
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.employment.validFrom`)}</div>
 <DatePicker className="w-full" name="valid_from" disabled={!data.canEdit} />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.employment.validTo`)}</div>
 <DatePicker className="w-full" name="valid_to" disabled={!data.canEdit} />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.employment.kind`)}</div>
 <Input name="employment_kind" defaultValue="EMPLOYEE" className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.employment.weeklyHours`)}</div>
 <Input name="weekly_hours" className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.employment.department`)}</div>
 <NativeSelect name="department_id" className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 {data.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.employment.location`)}</div>
 <NativeSelect name="location_id" className="w-full" disabled={!data.canEdit}>
 <option value="">—</option>
 {data.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.employment.jobTitle`)}</div>
 <Input name="job_title" className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.employment.note`)}</div>
 <Input name="note" className="w-full" disabled={!data.canEdit}  />
 </label>
 <div>
 <Button variant="outline" size="sm" disabled={!data.canEdit} type="submit">{t(`${BASE}.employment.add`)}</Button>
 </div>
 </form>
 </div>
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3">
 <div className="text-sm font-medium mb-2">{t(`${BASE}.employment.existingEntries`)}</div>
 <div className="space-y-2">
 {data.employments.length === 0 ? <div className="text-sm text-[var(--shell-text-secondary)]">{t(`${BASE}.employment.noEntries`)}</div> : null}
 {data.employments.map((e) => (
 <div key={e.id} className="rounded-[5px] border px-3 py-2 text-sm">
 <div className="font-medium">
 {e.valid_from}{e.valid_to ? ` → ${e.valid_to}` : ""} • {e.employment_kind}
 </div>
 <div className="text-[var(--shell-text-secondary)]">
 {e.weekly_hours ? `Hours: ${e.weekly_hours} • ` : ""}{e.job_title ?? ""}
 </div>
 {e.note ? <div className="text-[var(--shell-text-secondary)]">{e.note}</div> : null}
 </div>
 ))}
 </div>
 </div>
 </section>
 ) : null}
 {tab === "documents" ? (
 <section className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-4">
 <div className="text-sm font-semibold">{t(`${BASE}.documents.sectionTitle`)}</div>
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3">
 <div className="text-sm font-medium mb-2">{t(`${BASE}.documents.newDocument`)}</div>
 <form action={(fd) => addDocument(emp.id, fd)} className="grid grid-cols-1 gap-3">
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.documents.category`)}</div>
 <Input name="category" defaultValue="GENERAL" className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm sm:col-span-2">
 <div className="mb-1">{t(`${BASE}.documents.title`)}</div>
 <Input name="title" className="w-full" disabled={!data.canEdit}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.documents.issuer`)}</div>
 <Input name="issuer" className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.documents.issuedAt`)}</div>
 <DatePicker className="w-full" name="issued_at" disabled={!data.canEdit} />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.documents.expiresAt`)}</div>
 <DatePicker className="w-full" name="expires_at" disabled={!data.canEdit} />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.documents.storagePath`)}</div>
 <Input name="storage_path" className="w-full" disabled={!data.canEdit}  />
 </label>
 <label className="text-sm flex items-center gap-2 pt-6">
 <input type="checkbox" name="is_private" defaultChecked={false} disabled={!data.canEdit}  className="size-4 rounded-[5px] border border-input" />
 <span>{t(`${BASE}.documents.isPrivate`)}</span>
 </label>
 </div>
 <label className="text-sm">
 <div className="mb-1">{t(`${BASE}.documents.note`)}</div>
 <Input name="note" className="w-full" disabled={!data.canEdit}  />
 </label>
 <div>
 <Button variant="outline" size="sm" disabled={!data.canEdit} type="submit">{t(`${BASE}.documents.add`)}</Button>
 </div>
 </form>
 </div>
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3">
 <div className="text-sm font-medium mb-2">{t(`${BASE}.documents.list`)}</div>
 <div className="space-y-2">
 {data.documents.length === 0 ? <div className="text-sm text-[var(--shell-text-secondary)]">{t(`${BASE}.documents.noDocuments`)}</div> : null}
 {data.documents.map((d) => (
 <div key={d.id} className="rounded-[5px] border px-3 py-2 text-sm">
 <div className="font-medium">[{d.category}] {d.title}{d.is_private ? " • private" : ""}</div>
 <div className="text-[var(--shell-text-secondary)]">
 {d.issuer ? `Issuer: ${d.issuer} • ` : ""}
 {d.issued_at ? `Issued: ${d.issued_at} • ` : ""}
 {d.expires_at ? `Expires: ${d.expires_at}` : ""}
 </div>
 {d.note ? <div className="text-[var(--shell-text-secondary)]">{d.note}</div> : null}
 </div>
 ))}
 </div>
 </div>
 </section>
 ) : null}
 {tab === "roles" ? (
 <section className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-2">
 <div className="text-sm font-semibold">{t(`${BASE}.roles.sectionTitle`)}</div>
 <div className="text-sm">{t(`${BASE}.roles.hasLogin`)} <span className="font-medium">{emp.has_login ? t(`${BASE}.yes`) : t(`${BASE}.no`)}</span></div>
 <div className="text-sm">{t(`${BASE}.roles.userId`)} <span className="font-mono">{emp.user_id ?? "—"}</span></div>
 <div className="text-sm">My roles: {data.myRoles.join(", ") || "(none)"}</div>
 <div className="text-xs text-[var(--shell-text-secondary)]">{t(`${BASE}.roles.roleAssignHint`)}</div>
 </section>
 ) : null}
 {tab === "custom" ? (
 <CustomFieldsSection
 employeeId={emp.id}
 customFields={data.customFields}
 customFieldValues={data.customFieldValues}
 canEdit={data.canEdit}
 />
 ) : null}
 </div>
 );
}
