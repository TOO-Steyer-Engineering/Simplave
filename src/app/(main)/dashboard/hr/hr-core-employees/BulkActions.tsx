"use client";
import { Button } from "@/components/ui/button";
import { useState, useCallback } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
type Employee = {
 id: string;
 first_name: string | null;
 last_name: string | null;
 is_active: boolean;
 department_id: string | null;
 location_id: string | null;
};
type Department = { id: string; name: string | null };
type Location = { id: string; name: string | null };
type Props = {
 employees: Employee[];
 departments: Department[];
 locations: Location[];
};
export default function BulkActions({ employees, departments, locations }: Props) {
 const { t } = useI18n();
 const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
 const [action, setAction] = useState<string>("");
 const [actionValue, setActionValue] = useState<string>("");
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
 t("dashboard.personnel.hrCore.employees.list.bulkConfirmAction", { action: getActionLabel(action), count: String(selectedIds.size) })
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
 function getActionLabel(a: string): string {
 switch (a) {
 case "activate": return t("dashboard.personnel.hrCore.employees.list.activate");
 case "deactivate": return t("dashboard.personnel.hrCore.employees.list.deactivate");
 case "change_department": return t("dashboard.personnel.hrCore.employees.list.changeDepartment");
 case "change_location": return t("dashboard.personnel.hrCore.employees.list.changeLocation");
 default: return a;
 }
 }
 if (employees.length === 0) return null;
 return (
 <div className="space-y-2">
 {/* Selection bar */}
 <div className="flex items-center gap-3 rounded-[5px] border bg-[var(--color-neutral-100)] px-3 py-2">
 <label className="flex items-center gap-2 text-xs cursor-pointer">
 <input
 type="checkbox"
 checked={allSelected}
 onChange={toggleAll}
 className="rounded"
 />
 <span className="font-medium">
 {selectedIds.size > 0 ? t("dashboard.personnel.hrCore.employees.list.selected", { count: String(selectedIds.size) }) : t("dashboard.personnel.hrCore.employees.list.selectAll")}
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
 <NativeSelect
 value={actionValue}
 onChange={(e) => setActionValue(e.target.value)}
 className="text-xs rounded-[5px] border px-2 py-1"
 >
 <option value="">{t("dashboard.personnel.hrCore.employees.list.departmentSelectChoose")}</option>
 {departments.map((d) => (
 <option key={d.id} value={d.id}>{d.name ?? "—"}</option>
 ))}
 </NativeSelect>
 )}
 {action === "change_location" && (
 <NativeSelect
 value={actionValue}
 onChange={(e) => setActionValue(e.target.value)}
 className="text-xs rounded-[5px] border px-2 py-1"
 >
 <option value="">{t("dashboard.personnel.hrCore.employees.list.locationSelectChoose")}</option>
 {locations.map((l) => (
 <option key={l.id} value={l.id}>{l.name ?? "—"}</option>
 ))}
 </NativeSelect>
 )}
 <Button variant="default" size="sm" onClick={executeBulk} disabled={!action || executing || (action.startsWith("change_") && !actionValue)}>
 {executing ? t("dashboard.personnel.hrCore.employees.list.executing") : t("dashboard.personnel.hrCore.employees.list.execute")}
 </Button>
 <Button variant="outline" size="sm" onClick={() => setSelectedIds(new Set())}
 className="text-xs text-[var(--shell-text-muted)] hover:text-[var(--shell-text-secondary)]"
 >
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
 {/* Checkboxes to inject into table - expose via data attribute */}
 <div className="hidden" id="bulk-checkbox-data" data-selected={JSON.stringify(Array.from(selectedIds))} />
 </div>
 );
}
export function BulkCheckbox({ employeeId, selected, onToggle }: { employeeId: string; selected: boolean; onToggle: (id: string) => void }) {
 return (
 <Checkbox checked={selected} onCheckedChange={(checked) => onToggle(employeeId)}
  />
 );
}
