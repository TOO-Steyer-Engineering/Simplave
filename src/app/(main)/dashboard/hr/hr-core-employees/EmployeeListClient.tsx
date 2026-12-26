"use client";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { useState, useCallback } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
type EmployeeForList = {
 id: string;
 employee_number: string | null;
 first_name: string | null;
 last_name: string | null;
 email: string | null;
 work_email: string | null;
 is_active: boolean;
 photo_url: string | null;
 department_id: string | null;
 location_id: string | null;
 manager_employee_id: string | null;
 job_title: string | null;
 deptName: string;
 locName: string;
 mgrLabel: string;
};
type Department = { id: string; name: string };
type Location = { id: string; name: string };
type Props = {
 employees: EmployeeForList[];
 departments: Department[];
 locations: Location[];
 canBulk: boolean;
};
export default function EmployeeListClient({ employees, departments, locations, canBulk }: Props) {
 const { t } = useI18n();
 const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
 const [action, setAction] = useState("");
 const [actionValue, setActionValue] = useState("");
 const [executing, setExecuting] = useState(false);
 const [result, setResult] = useState<{ type: "ok" | "error"; msg: string } | null>(null);
 const allSelected = selectedIds.size === employees.length && employees.length > 0;
 const toggleAll = useCallback(() => {
 if (allSelected) {
 setSelectedIds(new Set());
 } else {
 setSelectedIds(new Set(employees.map((e) => e.id)));
 }
 }, [allSelected, employees]);
 const toggleOne = useCallback((id: string) => {
 setSelectedIds((prev) => {
 const next = new Set(prev);
 if (next.has(id)) next.delete(id);
 else next.add(id);
 return next;
 });
 }, []);
 async function executeBulk() {
 if (selectedIds.size === 0 || !action) return;
 const confirmed = confirm(
 t("dashboard.personnel.hrCore.employees.list.bulkConfirm", { count: String(selectedIds.size) })
 );
 if (!confirmed) return;
 setExecuting(true);
 setResult(null);
 try {
 const res = await fetch("/dashboard/hr/hr-core-employees/bulk", {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({
 action,
 employee_ids: Array.from(selectedIds),
 value: actionValue || null,
 }),
 });
 const data = await res.json();
 if (res.ok && data.success) {
 setResult({ type: "ok", msg: t("dashboard.personnel.hrCore.employees.list.bulkUpdated", { count: String(data.count) }) });
 setSelectedIds(new Set());
 setTimeout(() => window.location.reload(), 1500);
 } else {
 setResult({ type: "error", msg: data.error || t("dashboard.personnel.hrCore.employees.list.error") });
 }
 } catch {
 setResult({ type: "error", msg: t("dashboard.personnel.hrCore.employees.list.networkError") });
 } finally {
 setExecuting(false);
 }
 }
 return (
 <div className="space-y-2">
 {/* Bulk bar */}
 {canBulk && (
 <div className="flex items-center gap-3 rounded-[5px] border bg-[var(--color-neutral-100)] px-3 py-2 flex-wrap">
 <label className="flex items-center gap-2 text-xs cursor-pointer">
 <Checkbox checked={allSelected} onCheckedChange={() => toggleAll()} />
 <span className="font-medium">
 {selectedIds.size > 0 ? t("dashboard.personnel.hrCore.employees.list.selected", { count: String(selectedIds.size) }) : t("dashboard.personnel.hrCore.employees.list.all")}
 </span>
 </label>
 {selectedIds.size > 0 && (
 <>
 <div className="h-4 w-px bg-[var(--color-neutral-300)]" />
 <NativeSelect
 value={action}
 onChange={(e) => { setAction(e.target.value); setActionValue(""); }}
 className="text-xs rounded-[5px] border px-2 py-1"
 >
 <option value="">{t("dashboard.personnel.hrCore.employees.list.actionSelect")}</option>
 <option value="activate">{t("dashboard.personnel.hrCore.employees.list.activate")}</option>
 <option value="deactivate">{t("dashboard.personnel.hrCore.employees.list.deactivate")}</option>
 <option value="change_department">{t("dashboard.personnel.hrCore.employees.list.changeDepartment")}</option>
 <option value="change_location">{t("dashboard.personnel.hrCore.employees.list.changeLocation")}</option>
 </NativeSelect>
 {action === "change_department" && (
 <NativeSelect value={actionValue} onChange={(e) => setActionValue(e.target.value)} className="text-xs rounded-[5px] border px-2 py-1">
 <option value="">{t("dashboard.personnel.hrCore.employees.list.departmentSelect")}</option>
 {departments.map((d) => (<option key={d.id} value={d.id}>{d.name}</option>))}
 </NativeSelect>
 )}
 {action === "change_location" && (
 <NativeSelect value={actionValue} onChange={(e) => setActionValue(e.target.value)} className="text-xs rounded-[5px] border px-2 py-1">
 <option value="">{t("dashboard.personnel.hrCore.employees.list.locationSelect")}</option>
 {locations.map((l) => (<option key={l.id} value={l.id}>{l.name}</option>))}
 </NativeSelect>
 )}
 <Button variant="default" size="sm" onClick={executeBulk} disabled={!action || executing || (action.startsWith("change_") && !actionValue)}>
 {executing ? "…" : t("dashboard.personnel.hrCore.employees.list.execute")}
 </Button>
 <Button variant="outline" size="sm" onClick={() => setSelectedIds(new Set())} className="text-xs text-[var(--shell-text-muted)] hover:text-[var(--shell-text-secondary)]">
 {t("dashboard.personnel.hrCore.employees.list.deselect")}
 </Button>
 </>
 )}
 {result && (
 <span className={`text-xs ${result.type === "ok" ? "text-[var(--status-ok-fg)]" : "text-[var(--status-bad-fg)]"}`}>
 {result.msg}
 </span>
 )}
 </div>
 )}
 {/* Table */}
 <div className="ui-panel overflow-hidden">
 <div className="flex items-center justify-between gap-3 border-b border-[var(--shell-border-subtle)] px-4 py-3">
 <div className="text-sm text-[var(--shell-text-secondary)]">
 {t("dashboard.personnel.hrCore.employees.list.matches")}: <span className="font-medium text-[var(--shell-text-primary)]">{employees.length}</span>
 </div>
 </div>
 <div className="overflow-x-auto">
 <table className="min-w-[1100px] text-sm">
 <thead className="ui-thead">
 <tr className="text-left">
 {canBulk && <th className="px-2 py-2 w-8"></th>}
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrCore.employees.table.empNo")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrCore.employees.table.name")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrCore.employees.table.job")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrCore.employees.table.department")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrCore.employees.table.location")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrCore.employees.table.manager")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrCore.employees.table.email")}</th>
 <th className="px-4 py-2 font-medium">{t("dashboard.personnel.hrCore.employees.table.active")}</th>
 <th className="px-4 py-2 font-medium"></th>
 </tr>
 </thead>
 <tbody className="text-[var(--shell-text-primary)]">
 {employees.length === 0 ? (
 <tr className="border-t">
 <td className="px-4 py-6 text-[var(--shell-text-secondary)]" colSpan={canBulk ? 10 : 9}>
 {t("dashboard.personnel.hrCore.employees.list.noEmployees")}
 </td>
 </tr>
 ) : (
 employees.map((e) => {
 const first = (e.first_name ?? "").trim();
 const last = (e.last_name ?? "").trim();
 const displayName = [last, first].filter(Boolean).join(", ").trim() || "—";
 const email = (e.work_email ?? e.email ?? "").trim() || "—";
 const job = (e.job_title ?? "").trim() || "—";
 const empNo = (e.employee_number ?? "").trim() || "—";
 const href = `/dashboard/hr/hr-core-employees/${encodeURIComponent(e.id)}`;
 return (
 <tr key={e.id} className={`border-t ui-row-hover ${selectedIds.has(e.id) ? "ui-surface-brand-tint" : ""}`}>
 {canBulk && (
 <td className="px-2 py-2">
 <Checkbox checked={selectedIds.has(e.id)} onCheckedChange={(checked) => toggleOne(e.id)}
  />
 </td>
 )}
 <td className="px-4 py-2">{empNo}</td>
 <td className="px-4 py-2">
 <Link className="inline-flex items-center gap-2 font-medium text-[var(--shell-text-primary)] underline-offset-2 hover:underline" href={href}>
 {e.photo_url ? (
 <Image src={e.photo_url} alt="" width={28} height={28} className="h-7 w-7 rounded-full object-cover ring-1 ring-[var(--shell-border-subtle)]" unoptimized />
 ) : (
 <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--shell-muted-bg)] text-xs font-semibold text-[var(--shell-text-secondary)]">
 {(first?.[0] ?? "").toUpperCase()}{(last?.[0] ?? "").toUpperCase()}
 </span>
 )}
 {displayName}
 </Link>
 </td>
 <td className="px-4 py-2">{job}</td>
 <td className="px-4 py-2">{e.deptName}</td>
 <td className="px-4 py-2">{e.locName}</td>
 <td className="px-4 py-2">{e.mgrLabel}</td>
 <td className="px-4 py-2">{email}</td>
 <td className="px-4 py-2">
 <span className={e.is_active
 ? "inline-flex items-center rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--shell-card-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-ok-fg)]"
 : "inline-flex items-center rounded-[5px] border border-input bg-[var(--shell-card-bg)] px-2 py-0.5 text-xs font-medium text-[var(--shell-text-secondary)]"
 }>
 {e.is_active ? t("dashboard.personnel.hrCore.employees.list.yes") : t("dashboard.personnel.hrCore.employees.list.no")}
 </span>
 </td>
 <td className="px-4 py-2">
 <Link className="rounded-[5px] border border-input bg-[var(--shell-card-bg)] px-2 py-1 text-xs font-medium ui-row-hover" href={href}>
 {t("dashboard.personnel.hrCore.employees.list.edit")}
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
 </div>
 );
}
