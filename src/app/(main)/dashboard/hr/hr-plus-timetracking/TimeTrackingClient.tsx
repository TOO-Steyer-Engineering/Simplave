"use client";
import { Button } from "@/components/ui/button";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { useI18n } from "@/i18n/I18nProvider";
import { MonthPicker } from "@/components/ui/month-picker";
import { TimePicker } from "@/components/ui/time-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { ProjectTimeEntriesSection } from "./ProjectTimeEntriesSection";
import { InternalTimesSection } from "./InternalTimesSection";
import { PageHeaderSkeleton, TableSkeleton } from "@/components/ui/loading-skeletons";
type Employee = {
 id: string;
 first_name: string;
 last_name: string;
 employee_number: string | null;
};
type TimeEntry = {
 id: string;
 employee_id: string;
 entry_date: string;
 start_time: string | null;
 end_time: string | null;
 break_minutes: number;
 worked_hours: number;
 cost_center_id: string | null;
 project_id: string | null;
 description: string | null;
 entry_type: string;
};
type CostCenter = {
 id: string;
 code: string | null;
 name: string;
};
type Project = {
 id: string;
 code: string;
 name: string;
};
type DayEntry = {
 date: string;
 dayOfWeek: number;
 isWeekend: boolean;
 entry: TimeEntry | null;
};
type CellEdit = {
 employee_id: string;
 date: string;
 field: "start_time" | "end_time" | "worked_hours" | "break_minutes";
 value: string;
};
const TT = "dashboard.personnel.hrPlus.timetracking";

export function TimeTrackingClient() {
 const { t, locale } = useI18n();
 const router = useRouter();
 const searchParams = useSearchParams();
 const filterProjectId = searchParams.get("projectId");
 const [employees, setEmployees] = React.useState<Employee[]>([]);
 const [entries, setEntries] = React.useState<TimeEntry[]>([]);
 const [costCenters, setCostCenters] = React.useState<CostCenter[]>([]);
 const [projects, setProjects] = React.useState<Project[]>([]);
 const [loading, setLoading] = React.useState(true);
 const [saving, setSaving] = React.useState(false);
 const [banner, setBanner] = React.useState<{ type: "ok" | "error"; msg: string } | null>(null);
 const [selectedMonth, setSelectedMonth] = React.useState(() => {
 const now = new Date();
 return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
 });
 const [selectedEmployeeId, setSelectedEmployeeId] = React.useState<string>("");
 const [tenantId, setTenantId] = React.useState<string | null>(null);
 const [pendingEdits, setPendingEdits] = React.useState<Map<string, Partial<TimeEntry>>>(new Map());
 const [viewMode, setViewMode] = React.useState<"single" | "multi" | "internal">("single");
 const [multiEntries, setMultiEntries] = React.useState<Map<string, TimeEntry[]>>(new Map());
 const [validationErrors, setValidationErrors] = React.useState<Array<{ employee: string; date: string; msg: string }>>([]);
 const [loadingMulti, setLoadingMulti] = React.useState(false);
const [bulkMode, setBulkMode] = React.useState(false);
const [bulkSettings, setBulkSettings] = React.useState({
 start_time: "08:00",
 end_time: "16:30",
 break_minutes: "30",
 cost_center_id: "",
 project_id: "",
 });
 const [selectedDates, setSelectedDates] = React.useState<Set<string>>(new Set());
 const supabaseRef = React.useRef<ReturnType<typeof createSupabaseClient> | null>(null);

 function openProjectEntry(employeeId: string, entryDate: string) {
  setSelectedEmployeeId(employeeId);
  setSelectedMonth(entryDate.slice(0, 7));
  setViewMode("single");
  setBulkMode(false);
 }

 function clearProjectFilter() {
  router.push("/dashboard/hr/hr-plus-timetracking");
 }

 React.useEffect(() => {
 supabaseRef.current = createSupabaseClient();
 void loadInitialData();
 // eslint-disable-next-line react-hooks/exhaustive-deps -- loadInitialData is stable on mount
 }, []);
 React.useEffect(() => {
 if (selectedEmployeeId) {
 loadEntries();
 }
 // eslint-disable-next-line react-hooks/exhaustive-deps -- loadEntries depends on selectedMonth/selectedEmployeeId
 }, [selectedMonth, selectedEmployeeId]);
 async function loadInitialData() {
 const supabase = supabaseRef.current;
 if (!supabase) return;
 try {
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) return;
 // Role check via user_roles table
 type RoleJoinRow = { roles: { name: string }[] | null };
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = ((roleRes ?? []) as unknown as RoleJoinRow[])
 .flatMap((r) => r.roles ?? [])
 .map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (!canAccess) {
 setBanner({ type: "error", msg: t(`${TT}.noPermission`) });
 setLoading(false);
 return;
 }
 // Get tenant ID
 const { data: profile } = await supabase
 .from("profiles")
 .select("tenant_id")
 .eq("id", user.id)
 .maybeSingle();
 setTenantId(profile?.tenant_id ?? null);
 const [employeesRes, costCentersRes, projectsRes] = await Promise.all([
 supabase
 .from("hr_core_employees")
 .select("id, first_name, last_name, employee_number")
 .eq("is_active", true)
 .order("last_name"),
 supabase.rpc("cost_centers_list", { p_locale: locale }),
 supabase
 .from("projects")
 .select("id, code, name")
 .eq("status", "ACTIVE")
 .order("name"),
 ]);
 setEmployees(employeesRes.data ?? []);
 setCostCenters(
   ((costCentersRes.data ?? []) as Array<{ id: string; code: string | null; name: string; is_active: boolean }>)
     .filter((row) => row.is_active)
     .map((row) => ({ id: row.id, code: row.code, name: row.name }))
 );
 setProjects(projectsRes.data ?? []);
 } catch (err) {
 console.error("Failed to load data", err);
 } finally {
 setLoading(false);
 }
 }
 async function loadEntries() {
 const supabase = supabaseRef.current;
 if (!supabase || !selectedEmployeeId) return;
 try {
 const monthStart = `${selectedMonth}-01`;
 const nextMonth = new Date(monthStart);
 nextMonth.setMonth(nextMonth.getMonth() + 1);
 const monthEnd = new Date(nextMonth.getTime() - 1).toISOString().slice(0, 10);
 const { data } = await supabase
 .from("hr_core_time_entries")
 .select("*")
 .eq("employee_id", selectedEmployeeId)
 .gte("entry_date", monthStart)
 .lte("entry_date", monthEnd)
 .order("entry_date");
 setEntries(data ?? []);
 setPendingEdits(new Map());
 setSelectedDates(new Set());
 } catch (err) {
 console.error("Failed to load entries", err);
 }
 }
 async function loadMultiView() {
 const supabase = supabaseRef.current;
 if (!supabase || employees.length === 0) return;
 setLoadingMulti(true);
 try {
 const monthStart = `${selectedMonth}-01`;
 const nextMonth = new Date(monthStart);
 nextMonth.setMonth(nextMonth.getMonth() + 1);
 const monthEnd = new Date(nextMonth.getTime() - 1).toISOString().slice(0, 10);
 const { data } = await supabase
 .from("hr_core_time_entries")
 .select("*")
 .gte("entry_date", monthStart)
 .lte("entry_date", monthEnd)
 .order("entry_date");
 const entriesByEmp = new Map<string, TimeEntry[]>();
 for (const entry of (data ?? []) as TimeEntry[]) {
 const list = entriesByEmp.get(entry.employee_id) || [];
 list.push(entry);
 entriesByEmp.set(entry.employee_id, list);
 }
 setMultiEntries(entriesByEmp);
 // Run validation
 const errors: Array<{ employee: string; date: string; msg: string }> = [];
 for (const emp of employees) {
 const empEntries = entriesByEmp.get(emp.id) || [];
 const empName = `${emp.last_name}, ${emp.first_name}`;
 for (const entry of empEntries) {
 // Validation: Max hours per day
 if (entry.worked_hours > 10) {
 errors.push({ employee: empName, date: entry.entry_date, msg: `${entry.worked_hours.toFixed(1)}h (max. 10h empfohlen)` });
 }
 // Validation: Missing break for >6h
 if (entry.worked_hours > 6 && entry.break_minutes < 30) {
 errors.push({ employee: empName, date: entry.entry_date, msg: `Pause ${entry.break_minutes}min bei ${entry.worked_hours.toFixed(1)}h (min. 30min bei >6h)` });
 }
 // Validation: Missing break for >9h
 if (entry.worked_hours > 9 && entry.break_minutes < 45) {
 errors.push({ employee: empName, date: entry.entry_date, msg: `Pause ${entry.break_minutes}min bei ${entry.worked_hours.toFixed(1)}h (min. 45min bei >9h)` });
 }
 // Validation: Negative hours
 if (entry.worked_hours < 0) {
 errors.push({ employee: empName, date: entry.entry_date, msg: "Negative Arbeitszeit" });
 }
 }
 // Check total monthly hours (>200h warning)
 const totalHours = empEntries.reduce((s, e) => s + e.worked_hours, 0);
 if (totalHours > 200) {
 errors.push({ employee: empName, date: selectedMonth, msg: `Monatsgesamt: ${totalHours.toFixed(1)}h (>200h Warnung)` });
 }
 }
 setValidationErrors(errors);
 } catch (err) {
 console.error("Failed to load multi view", err);
 } finally {
 setLoadingMulti(false);
 }
 }
 React.useEffect(() => {
 if (viewMode === "multi" && employees.length > 0) {
 loadMultiView();
 }
 // eslint-disable-next-line react-hooks/exhaustive-deps -- loadMultiView reads employees/selectedMonth
 }, [viewMode, selectedMonth, employees.length]);
 function getDaysInMonth(): DayEntry[] {
 const monthStart = new Date(`${selectedMonth}-01`);
 const year = monthStart.getFullYear();
 const month = monthStart.getMonth();
 const daysInMonth = new Date(year, month + 1, 0).getDate();
 const days: DayEntry[] = [];
 for (let day = 1; day <= daysInMonth; day++) {
 const date = `${selectedMonth}-${String(day).padStart(2, "0")}`;
 const d = new Date(date);
 const dayOfWeek = d.getDay();
 const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
 const entry = entries.find((e) => e.entry_date === date) || null;
 days.push({ date, dayOfWeek, isWeekend, entry });
 }
 return days;
 }
 function getCellValue(day: DayEntry, field: keyof TimeEntry): string {
 const editKey = `${selectedEmployeeId}_${day.date}`;
 const pending = pendingEdits.get(editKey);
 if (pending && field in pending) {
 return String(pending[field] ?? "");
 }
 if (!day.entry) return "";
 const val = day.entry[field];
 if (val === null || val === undefined) return "";
 return String(val);
 }
 function handleCellChange(date: string, field: string, value: string) {
 const editKey = `${selectedEmployeeId}_${date}`;
 const existing = pendingEdits.get(editKey) || {};
 const updated = { ...existing, [field]: value };
 setPendingEdits(new Map(pendingEdits).set(editKey, updated));
 }
 function calculateHours(start: string, end: string, breakMins: number): number {
 if (!start || !end) return 0;
 const s = new Date(`2000-01-01T${start}`);
 const e = new Date(`2000-01-01T${end}`);
 const diffMs = e.getTime() - s.getTime();
 return Math.max(0, (diffMs / (1000 * 60 * 60)) - (breakMins / 60));
 }
 function toggleDateSelection(date: string) {
 const newSet = new Set(selectedDates);
 if (newSet.has(date)) {
 newSet.delete(date);
 } else {
 newSet.add(date);
 }
 setSelectedDates(newSet);
 }
 function selectWorkdays() {
 const days = getDaysInMonth();
 const newSet = new Set<string>();
 days.forEach((d) => {
 if (!d.isWeekend) newSet.add(d.date);
 });
 setSelectedDates(newSet);
 }
 function applyBulkSettings() {
 if (selectedDates.size === 0) {
 setBanner({ type: "error", msg: t(`${TT}.selectDaysFirst`) });
 setTimeout(() => setBanner(null), 3000);
 return;
 }
 const newEdits = new Map(pendingEdits);
 selectedDates.forEach((date) => {
 const editKey = `${selectedEmployeeId}_${date}`;
 const existing = newEdits.get(editKey) || {};
 const breakMins = parseInt(bulkSettings.break_minutes) || 0;
 const hours = calculateHours(bulkSettings.start_time, bulkSettings.end_time, breakMins);
 newEdits.set(editKey, {
 ...existing,
 start_time: bulkSettings.start_time,
 end_time: bulkSettings.end_time,
 break_minutes: breakMins,
 worked_hours: Math.round(hours * 100) / 100,
 cost_center_id: bulkSettings.cost_center_id || null,
 project_id: bulkSettings.project_id || null,
 });
 });
 setPendingEdits(newEdits);
 setBanner({ type: "ok", msg: t(`${TT}.daysUpdated`, { count: selectedDates.size }) });
 setTimeout(() => setBanner(null), 3000);
 }
 async function saveAllChanges() {
 if (pendingEdits.size === 0) {
 setBanner({ type: "error", msg: t(`${TT}.noChanges`) });
 setTimeout(() => setBanner(null), 3000);
 return;
 }
 if (!tenantId || !selectedEmployeeId) return;
 const supabase = supabaseRef.current;
 if (!supabase) return;
 setSaving(true);
 try {
 const upserts: Array<Partial<TimeEntry> & { tenant_id: string; employee_id: string; entry_date: string }> = [];
 pendingEdits.forEach((edits, key) => {
 const [empId, date] = key.split("_");
 if (empId !== selectedEmployeeId) return;
 const existingEntry = entries.find((e) => e.entry_date === date);
 const startTime = edits.start_time ?? existingEntry?.start_time ?? null;
 const endTime = edits.end_time ?? existingEntry?.end_time ?? null;
 const breakMins = edits.break_minutes ?? existingEntry?.break_minutes ?? 0;
 let workedHours = edits.worked_hours ?? existingEntry?.worked_hours ?? 0;
 // Recalculate if start/end changed but not worked_hours directly
 if ((edits.start_time || edits.end_time) && !edits.worked_hours && startTime && endTime) {
 workedHours = calculateHours(startTime, endTime, breakMins);
 }
 if (workedHours > 0) {
 upserts.push({
 tenant_id: tenantId,
 employee_id: selectedEmployeeId,
 entry_date: date,
 start_time: startTime,
 end_time: endTime,
 break_minutes: breakMins,
 worked_hours: Math.round(workedHours * 100) / 100,
 cost_center_id: edits.cost_center_id ?? existingEntry?.cost_center_id ?? null,
 project_id: edits.project_id ?? existingEntry?.project_id ?? null,
 description: edits.description ?? existingEntry?.description ?? null,
 entry_type: "WORK",
 });
 }
 });
 if (upserts.length > 0) {
 const { error } = await supabase.from("hr_core_time_entries").upsert(upserts, {
 onConflict: "employee_id,entry_date",
 });
 if (error) throw error;
 }
 setBanner({ type: "ok", msg: t(`${TT}.entriesSaved`, { count: upserts.length }) });
 loadEntries();
 } catch (err: unknown) {
 const msg = err instanceof Error ? err.message : t(`${TT}.saveFailed`);
 setBanner({ type: "error", msg });
 } finally {
 setSaving(false);
 setTimeout(() => setBanner(null), 4000);
 }
 }
 const days = getDaysInMonth();
 const totalHours = entries.reduce((sum, e) => sum + e.worked_hours, 0);
 const pendingCount = pendingEdits.size;
 if (loading) {
 return (
 <div className="space-y-4">
 <ShellPageTitle title={t(`${TT}.title`)} />
 <PageHeaderSkeleton />
 <TableSkeleton rows={8} columns={6} className="ui-section p-5" />
 </div>
 );
 }
 return (
 <div className="space-y-6">
 <ShellPageTitle title={t(`${TT}.title`)} description={t(`${TT}.subtitle`)} />
  
 {banner && (
 <div
 className={`rounded-[5px] border px-4 py-3 text-sm ${
 banner.type === "ok"
 ? "ui-status ui-status--ok"
 : "ui-status ui-status--bad"
 }`}
 >
 {banner.msg}
 </div>
 )}
 {filterProjectId ? (
  <ProjectTimeEntriesSection
    projectId={filterProjectId}
    onOpenEntry={openProjectEntry}
    onClearFilter={clearProjectFilter}
  />
 ) : null}
 {/* View Toggle */}
 <div className="flex gap-2">
 <Button variant="outline" size="sm" onClick={() => setViewMode("single")}
 className={`rounded-[5px] border px-3 py-1.5 text-xs font-medium ${viewMode === "single" ? "bg-company-primary !text-white" : "bg-[var(--shell-card-bg)] hover:bg-[var(--shell-nav-hover-bg)]"}`}
 >
 {t(`${TT}.singleView`)}
 </Button>
 <Button variant="outline" size="sm" onClick={() => setViewMode("multi")}
 className={`rounded-[5px] border px-3 py-1.5 text-xs font-medium ${viewMode === "multi" ? "bg-company-primary !text-white" : "bg-[var(--shell-card-bg)] hover:bg-[var(--shell-nav-hover-bg)]"}`}
 >
 {t(`${TT}.multiView`)}
 </Button>
 <Button variant="outline" size="sm" onClick={() => setViewMode("internal")}
 className={`rounded-[5px] border px-3 py-1.5 text-xs font-medium ${viewMode === "internal" ? "bg-company-primary !text-white" : "bg-[var(--shell-card-bg)] hover:bg-[var(--shell-nav-hover-bg)]"}`}
 >
 {t(`${TT}.internalTimes.viewToggle`)}
 </Button>
 </div>
 {/* Controls */}
 <div className="flex flex-wrap items-end gap-4">
 {viewMode === "single" && (
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("hr.employee")} *</div>
 <NativeSelect
 value={selectedEmployeeId}
 onChange={(e) => setSelectedEmployeeId(e.target.value)}
 className="rounded-[5px] border px-3 py-2 min-w-[250px]"
 >
 <option value="">{t("common.pleaseChoose")}</option>
 {employees.map((emp) => (
 <option key={emp.id} value={emp.id}>
 {emp.last_name}, {emp.first_name} {emp.employee_number && `(#${emp.employee_number})`}
 </option>
 ))}
 </NativeSelect>
 </label>
 )}
 {viewMode !== "internal" && (
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${TT}.month`)}</div>
 <MonthPicker
 className="w-full rounded-[5px] border px-3 py-2"
 value={selectedMonth}
 onChange={setSelectedMonth}
 />
 </label>
 )}
 {viewMode === "single" && (
 <button
 onClick={() => setBulkMode(!bulkMode)}
 className={`rounded px-4 py-2 text-sm border ${bulkMode ? "bg-[var(--theme-button-primary-bg)] text-white" : "bg-[var(--shell-card-bg)]"}`}
 >
 {t(`${TT}.bulkMode`)}
 </button>
 )}
 {pendingCount > 0 && (
 <Button variant="success" size="sm" onClick={saveAllChanges} disabled={saving}>
 {saving ? t(`${TT}.saving`) : t(`${TT}.saveChanges`, { count: pendingCount })}
 </Button>
 )}
 </div>
 {/* Bulk Settings Panel */}
 {viewMode === "single" && bulkMode && selectedEmployeeId && (
 <div className="rounded-[5px] border bg-[var(--theme-brand-callout-bg)] border-[var(--theme-brand-callout-border)] p-5">
 <h3 className="font-medium text-[var(--theme-ink)] mb-4">{t(`${TT}.bulk.title`)}</h3>
 <div className="grid grid-cols-1 md:grid-cols-6 gap-4 mb-4">
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${TT}.bulk.start`)}</div>
 <TimePicker
 className="w-full rounded-[5px] border px-3 py-2"
 value={bulkSettings.start_time}
 onChange={(v) => setBulkSettings({ ...bulkSettings, start_time: v })}
 />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${TT}.bulk.end`)}</div>
 <TimePicker
 className="w-full rounded-[5px] border px-3 py-2"
 value={bulkSettings.end_time}
 onChange={(v) => setBulkSettings({ ...bulkSettings, end_time: v })}
 />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${TT}.bulk.breakMinutes`)}</div>
 <input
 type="number"
 value={bulkSettings.break_minutes}
 onChange={(e) => setBulkSettings({ ...bulkSettings, break_minutes: e.target.value })}
 className="w-full rounded-[5px] border px-3 py-2"
 />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${TT}.bulk.costCenter`)}</div>
 <NativeSelect
 value={bulkSettings.cost_center_id}
 onChange={(e) => setBulkSettings({ ...bulkSettings, cost_center_id: e.target.value })}
 className="w-full rounded-[5px] border px-3 py-2"
 >
 <option value="">{t(`${TT}.bulk.noneCostCenter`)}</option>
 {costCenters.map((cc) => (
 <option key={cc.id} value={cc.id}>{cc.code ? `${cc.code}: ` : ""}{cc.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t(`${TT}.bulk.project`)}</div>
 <NativeSelect
 value={bulkSettings.project_id}
 onChange={(e) => setBulkSettings({ ...bulkSettings, project_id: e.target.value })}
 className="w-full rounded-[5px] border px-3 py-2"
 >
 <option value="">{t(`${TT}.bulk.noneProject`)}</option>
 {projects.map((p) => (
 <option key={p.id} value={p.id}>{p.code}: {p.name}</option>
 ))}
 </NativeSelect>
 </label>
 <div className="flex items-end gap-2">
 <Button variant="outline" size="sm" onClick={selectWorkdays}>
 {t(`${TT}.workdays`)}
 </Button>
 <button
 onClick={applyBulkSettings}
 className="rounded bg-[var(--theme-button-primary-bg)] px-3 py-2 text-sm text-white hover:bg-[var(--theme-interactive-hover)]"
 >
 {t(`${TT}.bulkApply`)}
 </button>
 </div>
 </div>
 <div className="text-sm text-[var(--theme-ink)]">
 {t(`${TT}.bulkSelectedHint`, { count: selectedDates.size })}
 </div>
 </div>
 )}
 {/* Calendar/Grid View */}
 {viewMode === "single" && selectedEmployeeId && (
 <div className="ui-section p-5 overflow-x-auto">
 <div className="flex items-center justify-between mb-4">
 <h2 className="font-medium">{t(`${TT}.monthOverviewHours`, { hours: totalHours.toFixed(1) })}</h2>
 </div>
 <table className="min-w-full text-sm border">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr>
 <th className="px-2 py-2 text-left font-medium border-b w-20">{t(`${TT}.table.day`)}</th>
 <th className="px-2 py-2 text-left font-medium border-b w-12">{t(`${TT}.table.weekdayShort`)}</th>
 <th className="px-2 py-2 text-left font-medium border-b">{t(`${TT}.table.start`)}</th>
 <th className="px-2 py-2 text-left font-medium border-b">{t(`${TT}.table.end`)}</th>
 <th className="px-2 py-2 text-left font-medium border-b">{t(`${TT}.table.break`)}</th>
 <th className="px-2 py-2 text-left font-medium border-b">{t(`${TT}.table.hoursShort`)}</th>
 <th className="px-2 py-2 text-left font-medium border-b">{t(`${TT}.table.costCenterShort`)}</th>
 <th className="px-2 py-2 text-left font-medium border-b">{t(`${TT}.table.project`)}</th>
 {bulkMode && <th className="px-2 py-2 text-left font-medium border-b w-10">{t(`${TT}.table.selectionShort`)}</th>}
 </tr>
 </thead>
 <tbody>
 {days.map((day) => {
 const hasChanges = pendingEdits.has(`${selectedEmployeeId}_${day.date}`);
 const isSelected = selectedDates.has(day.date);
 return (
 <tr
 key={day.date}
 className={[
 day.isWeekend ? "bg-[var(--color-neutral-100)]" : "",
 hasChanges ? "bg-[var(--status-warn-bg)]" : "",
 isSelected ? "ring-2 ring-inset ring-[var(--theme-brand-primary)]" : "",
 ].join(" ")}
 >
 <td className="px-2 py-1 border-b font-medium">
 {new Date(day.date).getDate()}.
 </td>
 <td className={`px-2 py-1 border-b ${day.isWeekend ? "text-[var(--status-bad)]" : ""}`}>
 {t(`${TT}.table.weekday${day.dayOfWeek}`)}
 </td>
 <td className="px-1 py-1 border-b">
 <TimePicker
 className="w-full rounded-[5px] border px-1.5 py-1 text-sm"
 value={getCellValue(day, "start_time")}
 onChange={(v) => handleCellChange(day.date, "start_time", v)}
 />
 </td>
 <td className="px-1 py-1 border-b">
 <TimePicker
 className="w-full rounded-[5px] border px-1.5 py-1 text-sm"
 value={getCellValue(day, "end_time")}
 onChange={(v) => handleCellChange(day.date, "end_time", v)}
 />
 </td>
 <td className="px-1 py-1 border-b">
 <input
 type="number"
 value={getCellValue(day, "break_minutes")}
 onChange={(e) => handleCellChange(day.date, "break_minutes", e.target.value)}
 className="w-14 rounded-[5px] border px-1.5 py-1 text-sm text-center"
 />
 </td>
 <td className="px-1 py-1 border-b">
 <input
 type="number"
 step="0.25"
 value={getCellValue(day, "worked_hours")}
 onChange={(e) => handleCellChange(day.date, "worked_hours", e.target.value)}
 className="w-16 rounded-[5px] border px-1.5 py-1 text-sm font-medium text-center"
 />
 </td>
 <td className="px-1 py-1 border-b">
 <NativeSelect
 value={getCellValue(day, "cost_center_id")}
 onChange={(e) => handleCellChange(day.date, "cost_center_id", e.target.value)}
 className="w-full rounded-[5px] border px-1 py-1 text-xs"
 >
 <option value="">—</option>
 {costCenters.map((cc) => (
 <option key={cc.id} value={cc.id}>{cc.code || cc.name}</option>
 ))}
 </NativeSelect>
 </td>
 <td className="px-1 py-1 border-b">
 <NativeSelect
 value={getCellValue(day, "project_id")}
 onChange={(e) => handleCellChange(day.date, "project_id", e.target.value)}
 className="w-full rounded-[5px] border px-1 py-1 text-xs"
 >
 <option value="">—</option>
 {projects.map((p) => (
 <option key={p.id} value={p.id}>{p.code}</option>
 ))}
 </NativeSelect>
 </td>
 {bulkMode && (
 <td className="px-1 py-1 border-b text-center">
 <Checkbox checked={isSelected} onCheckedChange={(checked) => toggleDateSelection(day.date)}
  />
 </td>
 )}
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 )}
 {viewMode === "single" && !selectedEmployeeId && (
 <div className="ui-section p-8 text-center">
 <p className="text-[var(--shell-text-muted)]">{t(`${TT}.states.selectEmployeeHint`)}</p>
 </div>
 )}
 {/* Internal (unassigned) punch-clock times */}
 {viewMode === "internal" && <InternalTimesSection projects={projects} />}
 {/* Multi-Employee View */}
 {viewMode === "multi" && (
 <div className="space-y-4">
 {/* Validation Warnings */}
 {validationErrors.length > 0 && (
 <div className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-5">
 <h3 className="font-medium text-[var(--status-warn-fg)] mb-2">{t(`${TT}.validationTitle`, { count: validationErrors.length })}</h3>
 <div className="max-h-48 overflow-y-auto space-y-1">
 {validationErrors.map((e, i) => (
 <div key={i} className="text-sm text-[var(--status-warn-fg)] flex flex-wrap gap-x-3 gap-y-0.5">
 <span className="font-medium sm:min-w-[160px]">{e.employee}</span>
 <span className="text-[var(--status-warn-fg)] sm:min-w-[80px]">{e.date}</span>
 <span>{e.msg}</span>
 </div>
 ))}
 </div>
 </div>
 )}
 {loadingMulti ? (
 <TableSkeleton rows={6} columns={5} className="py-4" />
 ) : (
 <div className="ui-section p-5 overflow-x-auto">
 <h2 className="font-medium mb-4">{t(`${TT}.monthOverviewAll`, { month: selectedMonth })}</h2>
 <table className="min-w-full text-sm border">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr>
 <th className="px-3 py-2 text-left font-medium border-b sticky left-0 bg-[var(--color-neutral-100)] z-10">{t("hr.employee")}</th>
 <th className="px-3 py-2 text-right font-medium border-b">{t(`${TT}.daysWorked`)}</th>
 <th className="px-3 py-2 text-right font-medium border-b">{t(`${TT}.hoursTotal`)}</th>
 <th className="px-3 py-2 text-right font-medium border-b">{t(`${TT}.avgPerDay`)}</th>
 <th className="px-3 py-2 text-right font-medium border-b">{t(`${TT}.avgBreak`)}</th>
 <th className="px-3 py-2 text-center font-medium border-b">{t(`${TT}.warnings.title`)}</th>
 <th className="px-3 py-2 font-medium border-b"></th>
 </tr>
 </thead>
 <tbody>
 {employees.map((emp) => {
 const empEntries = multiEntries.get(emp.id) || [];
 const totalHrs = empEntries.reduce((s, e) => s + e.worked_hours, 0);
 const daysWorked = empEntries.filter((e) => e.worked_hours > 0).length;
 const avgHrs = daysWorked > 0 ? totalHrs / daysWorked : 0;
 const avgBreak = daysWorked > 0
 ? empEntries.reduce((s, e) => s + e.break_minutes, 0) / daysWorked
 : 0;
 const empWarnings = validationErrors.filter(
 (e) => e.employee === `${emp.last_name}, ${emp.first_name}`
 );
 const hasWarnings = empWarnings.length > 0;
 return (
 <tr key={emp.id} className={`border-b hover:bg-[var(--shell-nav-hover-bg)] ${hasWarnings ? "bg-[var(--status-warn-bg)]" : ""}`}>
 <td className="px-3 py-2 font-medium sticky left-0 bg-[var(--shell-card-bg)] z-10">
 <button
 className="ui-link text-left"
 onClick={() => { setSelectedEmployeeId(emp.id); setViewMode("single"); }}
 >
 {emp.last_name}, {emp.first_name}
 </button>
 {emp.employee_number && (
 <span className="text-xs text-[var(--shell-text-muted)] ml-1">#{emp.employee_number}</span>
 )}
 </td>
 <td className="px-3 py-2 text-right">{daysWorked}</td>
 <td className="px-3 py-2 text-right font-medium">{totalHrs.toFixed(1)}</td>
 <td className="px-3 py-2 text-right">{avgHrs.toFixed(1)}</td>
 <td className="px-3 py-2 text-right">{Math.round(avgBreak)} {t(`${TT}.minShort`)}</td>
 <td className="px-3 py-2 text-center">
 {hasWarnings ? (
 <span className="text-[var(--status-warn-fg)] font-medium" title={t(`${TT}.warnings.tooltipAll`, { count: empWarnings.length })}>
 {empWarnings.length}
 </span>
 ) : (
 <span className="text-[var(--status-ok-fg)]">{t(`${TT}.ok`)}</span>
 )}
 </td>
 <td className="px-3 py-2">
 <button
 className="rounded-[5px] border border-[var(--shell-border-strong)] px-2 py-1 text-xs hover:bg-[var(--shell-muted-bg)]"
 onClick={() => { setSelectedEmployeeId(emp.id); setViewMode("single"); }}
 >
 {t(`${TT}.details`)}
 </button>
 </td>
 </tr>
 );
 })}
 </tbody>
 <tfoot className="bg-[var(--color-neutral-100)] font-medium">
 <tr>
 <td className="px-3 py-2 sticky left-0 bg-[var(--color-neutral-100)]">{t(`${TT}.totalEmployees`, { count: employees.length })}</td>
 <td className="px-3 py-2 text-right">
 {Array.from(multiEntries.values()).reduce((s, entries) =>
 s + entries.filter((e) => e.worked_hours > 0).length, 0
 )}
 </td>
 <td className="px-3 py-2 text-right">
 {Array.from(multiEntries.values()).reduce((s, entries) =>
 s + entries.reduce((es, e) => es + e.worked_hours, 0), 0
 ).toFixed(1)}
 </td>
 <td colSpan={2}></td>
 <td className="px-3 py-2 text-center">
 {validationErrors.length > 0 ? (
 <span className="text-[var(--status-warn-fg)]">{t(`${TT}.warnings.count`, { count: validationErrors.length })}</span>
 ) : (
 <span className="text-[var(--status-ok-fg)]">{t(`${TT}.warnings.none`)}</span>
 )}
 </td>
 <td></td>
 </tr>
 </tfoot>
 </table>
 </div>
 )}
 </div>
 )}
 </div>
 );
}
