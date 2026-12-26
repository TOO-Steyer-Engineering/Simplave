"use client";
import { Button } from "@/components/ui/button";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { useState, useEffect, useRef, useCallback, useMemo, type ComponentType, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet, ShieldAlert } from "lucide-react";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import type { HrPayrollTabKey } from "@/lib/hr/hr-payroll-nav";
import {
 employeesMissingPayrollInput,
 isPayrollInputUniqueViolation,
 payrollInputCodeOptionLabel,
 payrollInputSeedRows,
 payrollMovementSeedLines,
} from "@/lib/hr/payroll-period-inputs";
import { Badge } from "@/components/ui/badge";
import { ReportingKpiCard } from "@/components/company/ReportingKpiCard";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseToolbar } from "@/components/ui/list-browse-toolbar";
import { NativeSelect } from "@/components/ui/native-select";
import Link from "next/link";
import {
  PayrollPeriodsBrowseTable,
  type PayrollPeriodRow,
} from "@/components/hr/payroll/PayrollPeriodsBrowseTable";
import { PayrollExportRunsBrowseTable } from "@/components/hr/payroll/PayrollExportRunsBrowseTable";
import { PayrollAllowancesBrowseTable } from "@/components/hr/payroll/PayrollAllowancesBrowseTable";
import { PayrollPeriodViewDialog } from "@/components/hr/payroll/PayrollPeriodViewDialog";
import { PayrollPeriodEmployeesBrowseTable } from "@/components/hr/payroll/PayrollPeriodEmployeesBrowseTable";
import { PayrollInputLinesBrowseTable } from "@/components/hr/payroll/PayrollInputLinesBrowseTable";
import { PayrollInternalCodeSystemPanel } from "@/components/hr/payroll/PayrollInternalCodeSystemPanel";
import { payrollPeriodStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { Input } from "@/components/ui/input";
import {
 useClearListSearchQuery,
 useListSearchQuery,
} from "@/lib/search/use-list-search-query";
// =====================================================
// Types
// =====================================================
type PayPeriod = {
 id: string;
 tenant_id: string;
 legal_entity_id: string | null;
 year: number;
 month: number;
 cutoff_date: string | null;
 status: string;
 opened_at: string | null;
 approved_at: string | null;
 exported_at: string | null;
 notes: string | null;
};
export type Employee = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  employee_number: string | null;
  is_active: boolean;
};
type LegalEntity = { id: string; name: string; country: string };
type InputCode = { id: string; line_type: string; code: string; default_unit: string; description: string; sort_order: number };
type DatevTarget = { id: string; name: string; program: string; advisor_no: string | null; client_no: string | null; is_active: boolean };
type ExportRun = {
 id: string;
 status: string;
 employees_total: number;
 employees_exported: number;
 lines_total: number;
 total_amount: number;
 warnings_count: number;
 errors_count: number;
 created_at: string;
 pay_periods: { year: number; month: number } | null;
 datev_targets: { name: string; program: string } | null;
};
type Allowance = {
 id: string;
 employee_id: string;
 type: string;
 name: string;
 amount: number;
 is_taxable: boolean;
 is_sv_relevant: boolean;
 valid_from: string;
 valid_to: string | null;
 employees?: { first_name: string | null; last_name: string | null };
};
export type PayrollExportEmployee = {
  employee_id: string;
  first_name: string | null;
  last_name: string | null;
  employee_number?: string | null;
  vwl_participation?: boolean;
  vwl_employer_amount?: number;
  vwl_employee_amount?: number;
  pension_participation?: boolean;
  pension_employee_contribution?: number;
  bank_iban?: string | null;
  tax_id?: string | null;
  social_security_number?: string | null;
  birth_date?: string | null;
};
type PayrollInputWithEmployee = {
  id: string;
  employee_id: string;
  hr_core_employees: { first_name: string | null; last_name: string | null; employee_number: string | null } | null;
};
type PayrollInput = {
 id: string;
 employee_id: string;
 employment_id: string | null;
 state: string;
};
type PayrollInputLine = {
 id: string;
 payroll_input_id: string;
 line_type: string;
 code: string;
 quantity: number | null;
 unit: string | null;
 amount: number | null;
 notes: string | null;
};
// =====================================================
// Component
// =====================================================
const BASE = "dashboard.personnel.hrCore.payroll";

export function PayrollClient({
 activeTab, urlOk, urlError, initialPeriodId = "",
 periods, employees, legalEntities, inputCodes, datevTargets, exportRuns, allowances, exportData,
}: {
 activeTab: HrPayrollTabKey;
 urlOk: string;
 urlError: string;
 initialPeriodId?: string;
 periods: PayPeriod[];
 employees: Employee[];
 legalEntities: LegalEntity[];
 inputCodes: InputCode[];
 datevTargets: DatevTarget[];
 exportRuns: ExportRun[];
 allowances: Allowance[];
 exportData: PayrollExportEmployee[];
}) {
 const t = useT();
 const router = useRouter();
 const fmt = useRegionalFormatters();
 const displayCurrencyCode = fmt.settings.defaultCurrencyCode;
 const [banner, setBanner] = useState<{ type: "ok" | "error"; msg: string } | null>(null);
 const [localPeriods, setLocalPeriods] = useState(periods);
 const [selectedPeriod, setSelectedPeriod] = useState<PayPeriod | null>(null);
 const [periodInputs, setPeriodInputs] = useState<PayrollInput[]>([]);
 const [periodLines, setPeriodLines] = useState<PayrollInputLine[]>([]);
 const [localExportRuns, setLocalExportRuns] = useState(exportRuns);
 const [localDatevTargets, setLocalDatevTargets] = useState(datevTargets);
 const [selectedEmployee, setSelectedEmployee] = useState<string>("");
 const [manualLineType, setManualLineType] = useState("one_off");
 const [manualCode, setManualCode] = useState("");
 const periodSearch = useListSearchQuery();
 const allowanceSearch = periodSearch;
 const exportRunSearch = periodSearch;
 const clearListSearchQuery = useClearListSearchQuery();
 const [periodStatusFilter, setPeriodStatusFilter] = useState("");
 const [periodYearFilter, setPeriodYearFilter] = useState("");
 const [periodIdFilter, setPeriodIdFilter] = useState("");
 const [periodCutoffFilter, setPeriodCutoffFilter] = useState("");
 const [exportStatusFilter, setExportStatusFilter] = useState("");
 const [exportPeriodFilter, setExportPeriodFilter] = useState("");
 const [exportTargetFilter, setExportTargetFilter] = useState("");
 const [exportEmployeesFilter, setExportEmployeesFilter] = useState("");
 const [exportRowsFilter, setExportRowsFilter] = useState("");
 const [exportAmountFilter, setExportAmountFilter] = useState("");
 const [exportCreatedFilter, setExportCreatedFilter] = useState("");
 const [allowanceEmployeeFilter, setAllowanceEmployeeFilter] = useState("");
 const [allowanceTypeFilter, setAllowanceTypeFilter] = useState("");
 const [allowanceTaxableFilter, setAllowanceTaxableFilter] = useState("");
 const [allowanceSvFilter, setAllowanceSvFilter] = useState("");
 const [allowanceAmountFilter, setAllowanceAmountFilter] = useState("");
 const [localAllowances, setLocalAllowances] = useState(allowances);
 const [periodView, setPeriodView] = useState<PayPeriod | null>(null);
 const supabaseRef = useRef<ReturnType<typeof createSupabaseClient> | null>(null);
 const getSb = useCallback(() => {
 const c = supabaseRef.current;
 if (!c) throw new Error("Supabase client not initialized");
 return c;
 }, []);
 useEffect(() => {
 supabaseRef.current = createSupabaseClient();
 }, []);
 useEffect(() => {
 if (!initialPeriodId || !supabaseRef.current) return;
 const period = periods.find((p) => p.id === initialPeriodId);
 if (period) void loadPeriodData(period);
 }, [initialPeriodId, periods]);
 useEffect(() => {
 setLocalAllowances(allowances);
 }, [allowances]);
 useEffect(() => {
 if (urlOk) { setBanner({ type: "ok", msg: t(`${BASE}.messages.success`) }); setTimeout(() => setBanner(null), 4000); }
 else if (urlError) { setBanner({ type: "error", msg: decodeURIComponent(urlError) }); setTimeout(() => setBanner(null), 8000); }
 }, [urlOk, urlError, t]);

 const filteredPeriods = useMemo(() => {
 return localPeriods.filter((p) => {
 if (periodStatusFilter && p.status !== periodStatusFilter) return false;
 if (periodYearFilter && String(p.year) !== periodYearFilter) return false;
 const periodId = `${p.year}-${String(p.month).padStart(2, "0")}`;
 if (periodCutoffFilter && (p.cutoff_date ?? "") !== periodCutoffFilter) return false;
 const idQ = periodIdFilter.trim().toLowerCase();
 if (idQ && !periodId.toLowerCase().includes(idQ)) return false;
 const q = periodSearch.trim().toLowerCase();
 if (!q) return true;
 const periodLabel = `${t(`${BASE}.monthNames.${p.month}`)} ${p.year}`.toLowerCase();
 const statusLabel = (t(`${BASE}.statusLabels.${p.status}`) || p.status).toLowerCase();
 return periodLabel.includes(q) || periodId.toLowerCase().includes(q) || statusLabel.includes(q) || String(p.year).includes(q);
 });
 }, [localPeriods, periodSearch, periodStatusFilter, periodYearFilter, periodIdFilter, periodCutoffFilter, t]);

 const periodCutoffFilterOptions = useMemo(() => {
 const dates = [
 ...new Set(localPeriods.map((p) => p.cutoff_date).filter(Boolean) as string[]),
 ].sort((a, b) => b.localeCompare(a));
 return [
 { value: "", label: t("projects.list.statusAll") },
 ...dates.map((d) => ({ value: d, label: fmt.date(d) })),
 ];
 }, [localPeriods, t, fmt]);

 const periodYearFilterOptions = useMemo(() => {
 const years = [...new Set(localPeriods.map((p) => p.year))].sort((a, b) => b - a);
 return [
 { value: "", label: t("projects.list.statusAll") },
 ...years.map((y) => ({ value: String(y), label: String(y) })),
 ];
 }, [localPeriods, t]);

 const periodStatusFilterOptions = useMemo(() => {
 const statuses = [...new Set(localPeriods.map((p) => p.status))];
 return [
 { value: "", label: t("projects.list.statusAll") },
 ...statuses.map((s) => ({
 value: s,
 label: t(`${BASE}.statusLabels.${s}`) || s,
 })),
 ];
 }, [localPeriods, t]);

 const filteredExportRuns = useMemo(() => {
 return localExportRuns.filter((r) => {
 if (exportStatusFilter && r.status !== exportStatusFilter) return false;
 if (exportPeriodFilter) {
 const key = r.pay_periods
 ? `${r.pay_periods.year}-${String(r.pay_periods.month).padStart(2, "0")}`
 : "";
 if (key !== exportPeriodFilter) return false;
 }
 if (exportTargetFilter) {
 const targetKey = r.datev_targets
 ? `${r.datev_targets.name}|${r.datev_targets.program}`
 : "";
 if (targetKey !== exportTargetFilter) return false;
 }
 if (exportAmountFilter && String(r.total_amount) !== exportAmountFilter) return false;
 if (exportCreatedFilter && r.created_at.slice(0, 10) !== exportCreatedFilter) return false;
 const empQ = exportEmployeesFilter.trim();
 if (empQ) {
 const empLabel = `${r.employees_exported}/${r.employees_total}`;
 if (!empLabel.includes(empQ)) return false;
 }
 const rowsQ = exportRowsFilter.trim();
 if (rowsQ && !String(r.lines_total).includes(rowsQ)) return false;
 const q = exportRunSearch.trim().toLowerCase();
 if (!q) return true;
 const period = r.pay_periods
 ? `${t(`${BASE}.monthNames.${r.pay_periods.month}`)} ${r.pay_periods.year}`.toLowerCase()
 : "";
 const target = r.datev_targets
 ? `${r.datev_targets.name} ${r.datev_targets.program}`.toLowerCase()
 : "";
 return period.includes(q) || target.includes(q) || r.status.toLowerCase().includes(q);
 });
 }, [
 localExportRuns,
 exportRunSearch,
 exportStatusFilter,
 exportPeriodFilter,
 exportTargetFilter,
 exportEmployeesFilter,
 exportRowsFilter,
 exportAmountFilter,
 exportCreatedFilter,
 t,
 ]);

 const exportAmountFilterOptions = useMemo(() => {
 const amounts = [...new Set(localExportRuns.map((r) => r.total_amount))].sort((a, b) => b - a);
 return [
 { value: "", label: t("projects.list.statusAll") },
 ...amounts.map((amount) => ({
 value: String(amount),
 label: fmt.currency(Math.round(amount * 100), displayCurrencyCode),
 })),
 ];
 }, [localExportRuns, t, fmt, displayCurrencyCode]);

 const exportCreatedFilterOptions = useMemo(() => {
 const days = [
 ...new Set(localExportRuns.map((r) => r.created_at.slice(0, 10))),
 ].sort((a, b) => b.localeCompare(a));
 return [
 { value: "", label: t("projects.list.statusAll") },
 ...days.map((day) => ({ value: day, label: fmt.date(day) })),
 ];
 }, [localExportRuns, t, fmt]);

 const exportStatusFilterOptions = useMemo(() => {
 const statuses = [...new Set(localExportRuns.map((r) => r.status))];
 return [
 { value: "", label: t("projects.list.statusAll") },
 ...statuses.map((s) => ({
 value: s,
 label: t(`${BASE}.exportSection.exportRunStatusLabels.${s}`) || s,
 })),
 ];
 }, [localExportRuns, t]);

 const exportPeriodFilterOptions = useMemo(() => {
 const keys = new Map<string, string>();
 for (const r of localExportRuns) {
 if (!r.pay_periods) continue;
 const key = `${r.pay_periods.year}-${String(r.pay_periods.month).padStart(2, "0")}`;
 const label = `${t(`${BASE}.monthNames.${r.pay_periods.month}`)} ${r.pay_periods.year}`;
 keys.set(key, label);
 }
 return [
 { value: "", label: t("projects.list.statusAll") },
 ...[...keys.entries()].map(([value, label]) => ({ value, label })),
 ];
 }, [localExportRuns, t]);

 const exportTargetFilterOptions = useMemo(() => {
 const keys = new Map<string, string>();
 for (const r of localExportRuns) {
 if (!r.datev_targets) continue;
 const key = `${r.datev_targets.name}|${r.datev_targets.program}`;
 keys.set(key, `${r.datev_targets.name} (${r.datev_targets.program})`);
 }
 return [
 { value: "", label: t("projects.list.statusAll") },
 ...[...keys.entries()].map(([value, label]) => ({ value, label })),
 ];
 }, [localExportRuns, t]);

 const filteredAllowances = useMemo(() => {
 return localAllowances.filter((a) => {
 if (allowanceTypeFilter && a.type !== allowanceTypeFilter) return false;
 if (allowanceTaxableFilter === "yes" && !a.is_taxable) return false;
 if (allowanceTaxableFilter === "no" && a.is_taxable) return false;
 if (allowanceSvFilter === "yes" && !a.is_sv_relevant) return false;
 if (allowanceSvFilter === "no" && a.is_sv_relevant) return false;
 if (allowanceAmountFilter && String(a.amount) !== allowanceAmountFilter) return false;
 if (allowanceEmployeeFilter) {
 const employeeKey = a.employees
 ? `${a.employees.last_name ?? ""}|${a.employees.first_name ?? ""}`.trim()
 : "";
 if (employeeKey !== allowanceEmployeeFilter) return false;
 }
 const q = allowanceSearch.trim().toLowerCase();
 if (!q) return true;
 const employee = a.employees
 ? `${a.employees.first_name ?? ""} ${a.employees.last_name ?? ""}`.trim().toLowerCase()
 : "";
 return employee.includes(q) || a.type.toLowerCase().includes(q) || a.name.toLowerCase().includes(q);
 });
 }, [localAllowances, allowanceSearch, allowanceTypeFilter, allowanceTaxableFilter, allowanceSvFilter, allowanceEmployeeFilter, allowanceAmountFilter]);

 const allowanceAmountFilterOptions = useMemo(() => {
 const amounts = [...new Set(localAllowances.map((a) => a.amount))].sort((a, b) => b - a);
 return [
 { value: "", label: t("projects.list.statusAll") },
 ...amounts.map((amount) => ({
 value: String(amount),
 label: fmt.currency(Math.round(amount * 100), displayCurrencyCode),
 })),
 ];
 }, [localAllowances, t, fmt, displayCurrencyCode]);

 const allowanceEmployeeFilterOptions = useMemo(() => {
 const keys = new Map<string, string>();
 for (const a of localAllowances) {
 if (!a.employees) continue;
 const key = `${a.employees.last_name ?? ""}|${a.employees.first_name ?? ""}`.trim();
 const label = `${a.employees.first_name ?? ""} ${a.employees.last_name ?? ""}`.trim();
 if (key && label) keys.set(key, label);
 }
 return [
 { value: "", label: t("projects.list.statusAll") },
 ...[...keys.entries()]
 .sort((a, b) => a[1].localeCompare(b[1], undefined, { sensitivity: "base" }))
 .map(([value, label]) => ({ value, label })),
 ];
 }, [localAllowances, t]);

 const allowanceTypeFilterOptions = useMemo(() => {
 const types = [...new Set(localAllowances.map((a) => a.type))].sort();
 return [
 { value: "", label: t("projects.list.statusAll") },
 ...types.map((type) => ({
 value: type,
 label: t(`${BASE}.allowances.types.${type}`),
 })),
 ];
 }, [localAllowances, t]);

 const periodEmployeeRows = useMemo(() => {
 return periodInputs.map((pi) => {
 const emp = employees.find((e) => e.id === pi.employee_id);
 const lineCount = periodLines.filter((l) => l.payroll_input_id === pi.id).length;
 const employeeLabel = emp
 ? `${emp.last_name ?? ""}, ${emp.first_name ?? ""}`.trim() || pi.employee_id.slice(0, 8)
 : pi.employee_id.slice(0, 8);
 return {
 inputId: pi.id,
 employeeId: pi.employee_id,
 employeeLabel,
 employeeNumber: emp?.employee_number,
 state: pi.state,
 lineCount,
 };
 });
 }, [periodInputs, periodLines, employees]);

 function resolvePeriod(row: PayrollPeriodRow): PayPeriod | undefined {
 return localPeriods.find((p) => p.id === row.id);
 }

 function openPeriodView(row: PayrollPeriodRow) {
 const full = resolvePeriod(row);
 if (full) setPeriodView(full);
 }

 async function openEmployeeDataFromPeriod(row: PayrollPeriodRow) {
 const full = resolvePeriod(row);
 if (!full) return;
 setPeriodView(null);
 await loadPeriodData(full);
 }

 // =====================================================
 // Period Management
 // =====================================================
 async function updatePeriodStatus(periodId: string, newStatus: string) {
 const updateFields: Record<string, unknown> = { status: newStatus };
 if (newStatus === "REVIEW") updateFields.reviewed_at = new Date().toISOString();
 if (newStatus === "APPROVED") updateFields.approved_at = new Date().toISOString();
 if (newStatus === "EXPORTED") updateFields.exported_at = new Date().toISOString();
 if (newStatus === "CLOSED") updateFields.closed_at = new Date().toISOString();
 const { error } = await getSb().from("hr_core_pay_periods").update(updateFields).eq("id", periodId);
 if (error) { setBanner({ type: "error", msg: error.message }); return; }
 setLocalPeriods(localPeriods.map(p => p.id === periodId ? { ...p, status: newStatus, ...updateFields } as PayPeriod : p));
 if (selectedPeriod?.id === periodId) setSelectedPeriod({ ...selectedPeriod, status: newStatus } as PayPeriod);
 setBanner({ type: "ok", msg: t(`${BASE}.messages.statusChanged`, { status: t(`${BASE}.statusLabels.${newStatus}`) }) });
 setTimeout(() => setBanner(null), 4000);
 }
 async function loadPeriodData(period: PayPeriod) {
 setSelectedPeriod(period);
 setSelectedEmployee("");
 const { data: inputs } = await getSb()
 .from("hr_core_payroll_inputs")
 .select("*")
 .eq("pay_period_id", period.id);
 setPeriodInputs(inputs ?? []);
 const inputIds = (inputs ?? []).map(i => i.id);
 if (inputIds.length > 0) {
 const { data: lines } = await getSb()
 .from("hr_core_payroll_input_lines")
 .select("*")
 .in("payroll_input_id", inputIds)
 .order("created_at");
 setPeriodLines(lines ?? []);
 } else {
 setPeriodLines([]);
 }
 }
 async function initializePeriodInputs(period: PayPeriod) {
 const { data: tenantId } = await getSb().rpc("current_tenant_id");
 const activeEmployees = employees.filter(e => e.is_active);
 const { data: existingRows, error: existingErr } = await getSb()
 .from("hr_core_payroll_inputs")
 .select("id, employee_id")
 .eq("pay_period_id", period.id);
 if (existingErr) {
 setBanner({ type: "error", msg: existingErr.message });
 return;
 }
 const missing = employeesMissingPayrollInput(activeEmployees, existingRows ?? []);
 if (missing.length > 0) {
 const rows = payrollInputSeedRows(String(tenantId ?? ""), period.id, missing);
 const { error: upsertErr } = await getSb()
 .from("hr_core_payroll_inputs")
 .upsert(rows, { onConflict: "pay_period_id,employee_id", ignoreDuplicates: true });
 if (upsertErr && !isPayrollInputUniqueViolation(upsertErr)) {
 setBanner({ type: "error", msg: upsertErr.message });
 return;
 }
 }
 // Aggregate time/absence data, then copy it onto the period movement lines the UI reads
 const { error: aggErr } = await getSb().rpc("aggregate_period_data", { p_pay_period_id: period.id });
 if (aggErr) {
 setBanner({ type: "error", msg: aggErr.message });
 await loadPeriodData(period);
 return;
 }
 const { data: inputsNow } = await getSb()
 .from("hr_core_payroll_inputs")
 .select("id, employee_id")
 .eq("pay_period_id", period.id);
 const inputIds = (inputsNow ?? []).map((row) => row.id);
 const { data: timeAggs } = await getSb()
 .from("hr_core_time_aggregates_monthly")
 .select("employee_id, code, quantity, unit")
 .eq("year", period.year)
 .eq("month", period.month);
 const { data: absAggs } = await getSb()
 .from("hr_core_absence_aggregates_monthly")
 .select("employee_id, code, quantity, unit")
 .eq("year", period.year)
 .eq("month", period.month);
 const { data: existingLines } = inputIds.length
 ? await getSb()
 .from("hr_core_payroll_input_lines")
 .select("payroll_input_id, line_type, code")
 .in("payroll_input_id", inputIds)
 : { data: [] };
 const seedLines = payrollMovementSeedLines({
 inputs: inputsNow ?? [],
 timeAggregates: timeAggs ?? [],
 absenceAggregates: absAggs ?? [],
 existingLines: existingLines ?? [],
 codes: inputCodes,
 });
 if (seedLines.length > 0) {
 const { error: lineErr } = await getSb().from("hr_core_payroll_input_lines").insert(seedLines);
 if (lineErr) {
 setBanner({ type: "error", msg: lineErr.message });
 await loadPeriodData(period);
 return;
 }
 }
 await loadPeriodData(period);
 setBanner({ type: "ok", msg: t(`${BASE}.messages.employeesInitialized`, { count: String(activeEmployees.length) }) });
 setTimeout(() => setBanner(null), 4000);
 }
 async function addManualInputLine(e: React.FormEvent<HTMLFormElement>) {
 e.preventDefault();
 if (!selectedPeriod || !selectedEmployee) {
 setBanner({ type: "error", msg: t(`${BASE}.messages.selectPeriodEmployee`) });
 return;
 }
 const fd = new FormData(e.currentTarget);
 const lineType = fd.get("line_type") as string;
 const code = fd.get("code") as string;
 const quantity = fd.get("quantity") as string;
 const amount = fd.get("amount") as string;
 const unit = fd.get("unit") as string;
 const notes = (fd.get("notes") as string) || null;
 let inputId: string;
 const existing = periodInputs.find(pi => pi.employee_id === selectedEmployee);
 if (existing) {
 inputId = existing.id;
 } else {
 const { data: dbExisting } = await getSb()
 .from("hr_core_payroll_inputs")
 .select("*")
 .eq("pay_period_id", selectedPeriod.id)
 .eq("employee_id", selectedEmployee)
 .maybeSingle();
 if (dbExisting) {
 inputId = dbExisting.id;
 setPeriodInputs([...periodInputs, dbExisting]);
 } else {
 const { data: tenantId } = await getSb().rpc("current_tenant_id");
 const { data: newInput, error: inputErr } = await getSb().from("hr_core_payroll_inputs").insert({
 tenant_id: tenantId,
 pay_period_id: selectedPeriod.id,
 employee_id: selectedEmployee,
 state: "DRAFT",
 }).select().single();
 if (inputErr && isPayrollInputUniqueViolation(inputErr)) {
 const { data: raced } = await getSb()
 .from("hr_core_payroll_inputs")
 .select("*")
 .eq("pay_period_id", selectedPeriod.id)
 .eq("employee_id", selectedEmployee)
 .maybeSingle();
 if (!raced) { setBanner({ type: "error", msg: inputErr.message }); return; }
 inputId = raced.id;
 setPeriodInputs([...periodInputs, raced]);
 } else if (inputErr || !newInput) {
 setBanner({ type: "error", msg: inputErr?.message ?? t(`${BASE}.messages.error`) });
 return;
 } else {
 inputId = newInput.id;
 setPeriodInputs([...periodInputs, newInput]);
 }
 }
 }
 const { data: line, error: lineErr } = await getSb().from("hr_core_payroll_input_lines").insert({
 payroll_input_id: inputId,
 line_type: lineType,
 code,
 quantity: quantity ? parseFloat(quantity) : null,
 unit: unit || null,
 amount: amount ? parseFloat(amount) : null,
 notes,
 }).select().single();
 if (lineErr) { setBanner({ type: "error", msg: lineErr.message }); return; }
 setPeriodLines([...periodLines, line]);
 setBanner({ type: "ok", msg: t(`${BASE}.messages.entryAdded`) });
 setTimeout(() => setBanner(null), 4000);
 (e.target as HTMLFormElement).reset();
 }
 async function deleteInputLine(lineId: string) {
 const { error } = await getSb().from("hr_core_payroll_input_lines").delete().eq("id", lineId);
 if (error) { setBanner({ type: "error", msg: error.message }); return; }
 setPeriodLines(periodLines.filter(l => l.id !== lineId));
 setBanner({ type: "ok", msg: t(`${BASE}.messages.entryDeleted`) });
 setTimeout(() => setBanner(null), 4000);
 }
 // =====================================================
 // Export
 // =====================================================
 async function runExport(periodId: string, datevTargetId: string) {
 const { data: tenantId } = await getSb().rpc("current_tenant_id");
 const period = localPeriods.find(p => p.id === periodId);
 if (!period) return;
 // Load inputs + lines for this period
 const { data: inputs } = await getSb().from("hr_core_payroll_inputs").select("*, hr_core_employees(employee_number, first_name, last_name)").eq("pay_period_id", periodId);
 const inputIds = (inputs ?? []).map((i: PayrollInputWithEmployee) => i.id);
 let allLines: Record<string, unknown>[] = [];
 if (inputIds.length > 0) {
 const { data: lines } = await getSb().from("hr_core_payroll_input_lines").select("*").in("payroll_input_id", inputIds);
 allLines = lines ?? [];
 }
 // Load mappings
 const { data: mappings } = await getSb().from("hr_core_datev_code_mappings").select("*").eq("datev_target_id", datevTargetId).eq("is_active", true);
 // Create export run
 const { data: run, error: runErr } = await getSb().from("hr_core_export_runs").insert({
 tenant_id: tenantId,
 pay_period_id: periodId,
 datev_target_id: datevTargetId,
 status: "CREATED",
 employees_total: (inputs ?? []).length,
 }).select().single();
 if (runErr || !run) { setBanner({ type: "error", msg: runErr?.message ?? t(`${BASE}.messages.exportError`) }); return; }
 // Generate ASCII content (simplified)
 const mappingMap = new Map((mappings ?? []).map((m: Record<string, unknown>) => [`${m.internal_line_type}:${m.internal_code}`, m]));
 let warnings = 0;
 let errors = 0;
 let exportedCount = 0;
 let totalAmount = 0;
 let linesCount = 0;
 const asciiLines: string[] = [];
 const datevH1 = [t("exports.hr.payrollDatev.headers.advisorNo"), t("exports.hr.payrollDatev.headers.clientNo"), t("exports.hr.payrollDatev.headers.year"), t("exports.hr.payrollDatev.headers.month"), t("exports.hr.payrollDatev.headers.createdDate")].map((h) => `"${h}"`).join(";");
 asciiLines.push(datevH1);
 const target = localDatevTargets.find(dt => dt.id === datevTargetId);
 asciiLines.push(`"${target?.advisor_no ?? ""}";"${target?.client_no ?? ""}";"${period.year}";"${period.month}";"${new Date().toISOString().slice(0, 10)}"`);
 asciiLines.push("");
 const datevH2 = [t("exports.hr.payrollDatev.headers.employeeNo"), t("exports.hr.payrollDatev.headers.wageType"), t("exports.hr.payrollDatev.headers.quantity"), t("exports.hr.payrollDatev.headers.amount"), t("exports.hr.payrollDatev.headers.costCenter")].map((h) => `"${h}"`).join(";");
 asciiLines.push(datevH2);
 for (const input of (inputs ?? []) as PayrollInputWithEmployee[]) {
 const emp = input.hr_core_employees;
 const empNo = emp?.employee_number ?? "";
 const empLines = allLines.filter((l: Record<string, unknown>) => l.payroll_input_id === input.id);
 if (empLines.length === 0) {
 await getSb().from("hr_core_export_errors").insert({
 export_run_id: run.id,
 severity: "WARNING",
 employee_id: input.employee_id,
 code: "NO_LINES",
 message: t("exports.hr.payrollDatev.errors.noMovementData", { firstName: emp?.first_name ?? "", lastName: emp?.last_name ?? "" }),
 });
 warnings++;
 continue;
 }
 exportedCount++;
 for (const line of empLines) {
 const key = `${line.line_type}:${line.code}`;
 const mapping = mappingMap.get(key) as Record<string, unknown> | undefined;
 if (!mapping && line.line_type !== "memo") {
 await getSb().from("hr_core_export_errors").insert({
 export_run_id: run.id,
 severity: "ERROR",
 employee_id: input.employee_id,
 code: "MISSING_MAPPING",
 message: t("exports.hr.payrollDatev.errors.noDatevMapping", { lineType: String(line.line_type ?? ""), code: String(line.code ?? "") }),
 });
 errors++;
 continue;
 }
 if (mapping) {
 const qty = line.quantity ?? "";
 const amt = line.amount ?? "";
 if (amt) totalAmount += Number(amt);
 linesCount++;
 asciiLines.push(`"${empNo}";"${mapping.datev_wage_type}";"${qty}";"${amt}";""`);
 }
 }
 }
 // Generate control report
 const controlLines: string[] = [];
 controlLines.push(`${t("exports.hr.payrollDatev.controlReport.key")};${t("exports.hr.payrollDatev.controlReport.value")}`);
 controlLines.push(`pay_period;${period.year}-${String(period.month).padStart(2, "0")}`);
 controlLines.push(`target_program;${target?.program ?? ""}`);
 controlLines.push(`employees_exported;${exportedCount}`);
 controlLines.push(`lines_total;${linesCount}`);
 controlLines.push(`total_amount_EUR;${totalAmount.toFixed(2)}`);
 controlLines.push(`generated_at;${new Date().toISOString()}`);
 controlLines.push(`warnings;${warnings}`);
 controlLines.push(`errors;${errors}`);
 const asciiContent = asciiLines.join("\n");
 const controlContent = controlLines.join("\n");
 // Store files
 const periodStr = `${period.year}-${String(period.month).padStart(2, "0")}`;
 await getSb().from("hr_core_export_files").insert([
 {
 export_run_id: run.id,
 file_name: `DATEV_${target?.program ?? "EXPORT"}_${periodStr}.csv`,
 file_type: "DATEV_ASCII",
 file_content: asciiContent,
 bytes: new TextEncoder().encode(asciiContent).length,
 },
 {
 export_run_id: run.id,
 file_name: `control_report_${periodStr}.csv`,
 file_type: "CONTROL_REPORT",
 file_content: controlContent,
 bytes: new TextEncoder().encode(controlContent).length,
 },
 ]);
 // Update run
 await getSb().from("hr_core_export_runs").update({
 status: errors > 0 ? "FAILED" : "GENERATED",
 employees_exported: exportedCount,
 lines_total: linesCount,
 total_amount: totalAmount,
 warnings_count: warnings,
 errors_count: errors,
 completed_at: new Date().toISOString(),
 }).eq("id", run.id);
 // Reload
 const { data: updatedRuns } = await getSb()
 .from("hr_core_export_runs")
 .select("*, hr_core_pay_periods(year, month), hr_core_datev_targets(name, program)")
 .order("created_at", { ascending: false })
 .limit(20);
 setLocalExportRuns(updatedRuns ?? []);
 if (errors > 0) {
 setBanner({ type: "error", msg: t(`${BASE}.messages.exportWithErrors`, { errors: String(errors), warnings: String(warnings) }) });
 } else {
 setBanner({ type: "ok", msg: t(`${BASE}.messages.exportSuccess`, { count: String(exportedCount), lines: String(linesCount) }) });
 }
 setTimeout(() => setBanner(null), 6000);
 }
 async function downloadExportFile(exportRunId: string, fileType: string) {
 const { data } = await getSb()
 .from("hr_core_export_files")
 .select("file_name, file_content")
 .eq("export_run_id", exportRunId)
 .eq("file_type", fileType)
 .single();
 if (!data?.file_content) { setBanner({ type: "error", msg: t(`${BASE}.messages.fileNotFound`) }); return; }
 const blob = new Blob(["\uFEFF" + data.file_content], { type: "text/csv;charset=utf-8" });
 const url = URL.createObjectURL(blob);
 const a = document.createElement("a");
 a.href = url;
 a.download = data.file_name;
 a.click();
 URL.revokeObjectURL(url);
 }
 // =====================================================
 // Render
 // =====================================================
 return (
 <div className="w-full min-w-0 space-y-4">
 <ShellPageTitle
 title={
 <span className="flex min-w-0 items-center gap-2">
 <span className="truncate">{t(`${BASE}.title`)}</span>
 <Badge variant="danger" className="shrink-0">
 {t(`${BASE}.alerts.sensitiveData`)}
 </Badge>
 </span>
 }
 trailing={
 activeTab === "periods" || activeTab === "allowances" || activeTab === "export" ? (
 <div className="flex shrink-0 flex-nowrap items-center gap-2">
 <ListBrowseToolbar
 placement="header"
 searchId={
 activeTab === "periods"
 ? "payroll-periods-search"
 : activeTab === "allowances"
 ? "payroll-allowances-search"
 : "payroll-export-runs-search"
 }
 searchValue={
 activeTab === "periods"
 ? periodSearch
 : activeTab === "allowances"
 ? allowanceSearch
 : exportRunSearch
 }
 onSearchChange={
 () => {}
 }
 filtersActive={
 (activeTab === "periods"
 ? periodSearch.trim() !== "" ||
 periodStatusFilter !== "" ||
 periodYearFilter !== "" ||
 periodIdFilter.trim() !== "" ||
 periodCutoffFilter !== ""
 : activeTab === "allowances"
 ? allowanceSearch.trim() !== "" ||
 allowanceEmployeeFilter !== "" ||
 allowanceTypeFilter !== "" ||
 allowanceTaxableFilter !== "" ||
 allowanceSvFilter !== "" ||
 allowanceAmountFilter !== ""
 : activeTab === "export"
 ? exportRunSearch.trim() !== "" ||
 exportStatusFilter !== "" ||
 exportPeriodFilter !== "" ||
 exportTargetFilter !== "" ||
 exportEmployeesFilter.trim() !== "" ||
 exportRowsFilter.trim() !== "" ||
 exportAmountFilter !== "" ||
 exportCreatedFilter !== ""
 : false)
 }
 onResetFilters={() => {
 clearListSearchQuery();
 if (activeTab === "periods") {
 setPeriodStatusFilter("");
 setPeriodYearFilter("");
 setPeriodIdFilter("");
 setPeriodCutoffFilter("");
 } else if (activeTab === "allowances") {
 setAllowanceEmployeeFilter("");
 setAllowanceTypeFilter("");
 setAllowanceTaxableFilter("");
 setAllowanceSvFilter("");
 setAllowanceAmountFilter("");
 } else if (activeTab === "export") {
 setExportStatusFilter("");
 setExportPeriodFilter("");
 setExportTargetFilter("");
 setExportEmployeesFilter("");
 setExportRowsFilter("");
 setExportAmountFilter("");
 setExportCreatedFilter("");
 }
 }}
 grow={false}
 />
 </div>
 ) : null
 }
 />
 
 {banner && (
 <div className={banner.type === "ok" ? "ui-alert-success" : "ui-alert-error"}>
 {banner.msg}
 </div>
 )}
 {/* ===== PERIODEN ===== */}
 {activeTab === "periods" && (
 <>
 <ListBrowsePageFrame>
 <ListBrowseTableSlot>
 <PayrollPeriodsBrowseTable
 periods={filteredPeriods}
 emptyMessage={t(`${BASE}.periodsSection.noPeriods`)}
 onOpenView={openPeriodView}
 onOpenEmployeeData={openEmployeeDataFromPeriod}
 selectedPeriodId={selectedPeriod?.id}
 statusFilter={periodStatusFilter}
 statusFilterOptions={periodStatusFilterOptions}
 onStatusFilterChange={setPeriodStatusFilter}
 yearFilter={periodYearFilter}
 yearFilterOptions={periodYearFilterOptions}
 onYearFilterChange={setPeriodYearFilter}
 idFilter={periodIdFilter}
 onIdFilterChange={setPeriodIdFilter}
 cutoffFilter={periodCutoffFilter}
 cutoffFilterOptions={periodCutoffFilterOptions}
 onCutoffFilterChange={setPeriodCutoffFilter}
 />
 </ListBrowseTableSlot>
 <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
 {filteredPeriods.length} {t(`${BASE}.periods`)}
 </div>
 </ListBrowsePageFrame>

 <PayrollPeriodViewDialog
 open={periodView != null}
 onOpenChange={(open) => { if (!open) setPeriodView(null); }}
 period={periodView}
 legalEntityName={
 periodView?.legal_entity_id
 ? legalEntities.find((le) => le.id === periodView.legal_entity_id)?.name
 : null
 }
 onOpenEmployeeData={(row) => openEmployeeDataFromPeriod(row)}
 onInitialize={(row) => {
 const full = resolvePeriod(row);
 if (full) initializePeriodInputs(full);
 }}
 onStatusChange={updatePeriodStatus}
 onGoExport={() => router.push(Routes.hr.payrollExport)}
 />

 {/* Period Detail (Mitarbeiterdaten) */}
 {selectedPeriod && (
 <div className="ui-section p-5 space-y-4">
 <div className="flex items-center justify-between">
 <h2 className="font-medium">
 {t(`${BASE}.monthNames.${selectedPeriod.month}`)} {selectedPeriod.year} — {t(`${BASE}.periodsSection.employeeData`)}
 </h2>
 <Badge variant={payrollPeriodStatusBadgeVariant(selectedPeriod.status)} className="text-[0.65rem]">
 {t(`${BASE}.statusLabels.${selectedPeriod.status}`)}
 </Badge>
 </div>
 <div className="text-sm text-[var(--shell-text-secondary)]">
 {t(`${BASE}.periodsSection.employeesInPeriod`, { count: String(periodInputs.length), lines: String(periodLines.length) })}
 </div>
 {/* Employee overview table */}
 <PayrollPeriodEmployeesBrowseTable
 rows={periodEmployeeRows}
 emptyMessage={t("common.noData")}
 selectedEmployeeId={selectedEmployee}
 onSelectEmployee={setSelectedEmployee}
 />
 {/* Manual Input Lines for selected employee */}
 {selectedEmployee && (
 <div className="border rounded-[5px] p-4 bg-[var(--color-neutral-100)] space-y-4">
 <div className="flex items-center justify-between">
 <h3 className="font-medium text-sm">
 {t(`${BASE}.periodsSection.movementData`)}: {(() => { const emp = employees.find(e => e.id === selectedEmployee); return emp ? `${emp.first_name ?? ""} ${emp.last_name ?? ""}`.trim() || "" : ""; })()}
 </h3>
 {(selectedPeriod.status === "OPEN" || selectedPeriod.status === "REVIEW") && (
 <span className="text-xs text-[var(--status-ok-fg)]">{t(`${BASE}.table.editable`)}</span>
 )}
 </div>
 {/* Existing lines for this employee */}
 {(() => {
 const pi = periodInputs.find(p => p.employee_id === selectedEmployee);
 const empLines = pi ? periodLines.filter(l => l.payroll_input_id === pi.id) : [];
 const canEditLines = selectedPeriod.status === "OPEN" || selectedPeriod.status === "REVIEW";
 return (
 <PayrollInputLinesBrowseTable
 lines={empLines}
 emptyMessage={t(`${BASE}.empty.noMovementsForEmployee`)}
 displayCurrencyCode={displayCurrencyCode}
 canEdit={canEditLines}
 onDelete={deleteInputLine}
 codeLabel={(code) =>
            payrollInputCodeOptionLabel(
              code,
              inputCodes.find((c) => c.code === code)?.description,
              t,
            )
 }
 unitLabel={(unit) => t(`${BASE}.manualEntry.unitOptions.${unit}`) || unit}
 />
 );
 })()}
 {/* Add manual line form */}
 {(selectedPeriod.status === "OPEN" || selectedPeriod.status === "REVIEW") && (
 <form onSubmit={addManualInputLine} className="border-t pt-3 space-y-2">
 <div className="text-sm font-medium">{t(`${BASE}.manualEntry.title`)}</div>
 <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2">
 <label className="text-xs">
 <div className="mb-0.5 ui-text-muted">{t(`${BASE}.manualEntry.type`)}</div>
 <NativeSelect
 name="line_type"
 value={manualLineType}
 onChange={(e) => { setManualLineType(e.target.value); setManualCode(""); }}
 className="w-full rounded-[5px] border px-2 py-1.5 text-sm"
 >
 {(["time","allowance","deduction","one_off","benefit","absence","memo"] as const).map((k) => (
 <option key={k} value={k}>{t(`${BASE}.lineTypeLabels.${k}`)}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-xs">
 <div className="mb-0.5 ui-text-muted">{t(`${BASE}.manualEntry.code`)}</div>
 <NativeSelect
 name="code"
 value={manualCode}
 onChange={(e) => setManualCode(e.target.value)}
 required
 className="w-full"
 >
 <option value="">{t(`${BASE}.manualEntry.choose`)}</option>
 {inputCodes.filter(c => c.line_type === manualLineType).map(c => (
 <option key={c.id} value={c.code}>{payrollInputCodeOptionLabel(c.code, c.description, t)}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-xs">
 <div className="mb-0.5 ui-text-muted">{t(`${BASE}.table.quantity`)}</div>
 <Input name="quantity" type="number" step="0.01" placeholder={t(`${BASE}.manualEntry.quantityPlaceholder`)} className="w-full"  />
 </label>
 <label className="text-xs">
 <div className="mb-0.5 ui-text-muted">{t(`${BASE}.manualEntry.unit`)}</div>
 <NativeSelect name="unit" className="w-full">
 <option value="hours">{t(`${BASE}.manualEntry.unitOptions.hours`)}</option>
 <option value="days">{t(`${BASE}.manualEntry.unitOptions.days`)}</option>
 <option value="amount">{t(`${BASE}.manualEntry.unitOptions.amount`)}</option>
 <option value="pieces">{t(`${BASE}.manualEntry.unitOptions.pieces`)}</option>
 <option value="percent">{t(`${BASE}.manualEntry.unitOptions.percent`)}</option>
 <option value="none">{t(`${BASE}.manualEntry.unitOptions.none`)}</option>
 </NativeSelect>
 </label>
 <label className="text-xs">
 <div className="mb-0.5 ui-text-muted">{t(`${BASE}.manualEntry.amountWithCurrency`, { currency: displayCurrencyCode })}</div>
 <Input name="amount" type="number" step="0.01" placeholder={t(`${BASE}.manualEntry.amountPlaceholder`)} className="w-full"  />
 </label>
 <label className="text-xs">
 <div className="mb-0.5 ui-text-muted">{t(`${BASE}.manualEntry.note`)}</div>
 <Input name="notes" placeholder={t(`${BASE}.manualEntry.notePlaceholder`)} className="w-full"  />
 </label>
 <div className="flex items-end">
 <Button variant="success" size="sm" className="inline-flex items-center justify-center" type="submit">
 {t(`${BASE}.manualEntry.add`)}
 </Button>
 </div>
 </div>
 </form>
 )}
 </div>
 )}
 </div>
 )}
 </>
 )}
 {/* ===== MONATSDATEN TAB ===== */}
 {activeTab === "data" && (
 <PayrollInternalCodeSystemPanel
 codes={inputCodes}
 title={t(`${BASE}.internalCodeSystem`)}
 description={t(`${BASE}.internalCodeSystemDesc`)}
 hintTitle={t(`${BASE}.hint`)}
 hintText={t(`${BASE}.hintText`)}
 lineTypeLabel={(type) => t(`${BASE}.lineTypeLabels.${type}`)}
 />
 )}
 {/* ===== ZULAGEN TAB ===== */}
 {activeTab === "allowances" && (
 <>
 <ListBrowsePageFrame>
 <ListBrowseTableSlot>
 <PayrollAllowancesBrowseTable
 allowances={filteredAllowances}
 emptyMessage={t(`${BASE}.allowances.empty`)}
 displayCurrencyCode={displayCurrencyCode}
 employeeFilter={allowanceEmployeeFilter}
 employeeFilterOptions={allowanceEmployeeFilterOptions}
 onEmployeeFilterChange={setAllowanceEmployeeFilter}
 typeFilter={allowanceTypeFilter}
 typeFilterOptions={allowanceTypeFilterOptions}
 onTypeFilterChange={setAllowanceTypeFilter}
 taxableFilter={allowanceTaxableFilter}
 onTaxableFilterChange={setAllowanceTaxableFilter}
 svFilter={allowanceSvFilter}
 onSvFilterChange={setAllowanceSvFilter}
 amountFilter={allowanceAmountFilter}
 amountFilterOptions={allowanceAmountFilterOptions}
 onAmountFilterChange={setAllowanceAmountFilter}
 />
 </ListBrowseTableSlot>
 <p className="mt-2 text-sm text-muted-foreground">
 <Link className="ui-link" href={Routes.hr.tariffs}>{t(`${BASE}.allowances.fromTariffsHint`)}</Link>
 </p>
 <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
 {filteredAllowances.length} {t(`${BASE}.tabs.allowancesBenefits`)}
 </div>
 </ListBrowsePageFrame>
 <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
 <div className="ui-section p-5">
 <h3 className="font-medium mb-4">{t(`${BASE}.vwlOverview`)}</h3>
 {exportData.filter(e => e.vwl_participation).length === 0 ? (
 <p className="text-sm ui-text-muted">{t(`${BASE}.vwlEmpty`)}</p>
 ) : (
 <div className="space-y-2">
 {exportData.filter(e => e.vwl_participation).map(e => (
 <div key={e.employee_id} className="flex items-center justify-between border rounded px-3 py-2">
 <span className="font-medium">{e.first_name ?? ""} {e.last_name ?? ""}</span>
 <div className="text-right text-sm">
          <div>AG: {fmt.currency(Math.round((e.vwl_employer_amount ?? 0) * 100))}</div>
          <div className="ui-text-muted">AN: {fmt.currency(Math.round((e.vwl_employee_amount ?? 0) * 100))}</div>
 </div>
 </div>
 ))}
 </div>
 )}
 </div>
 <div className="ui-section p-5">
 <h3 className="font-medium mb-4">{t(`${BASE}.bavOverview`)}</h3>
 {exportData.filter(e => e.pension_participation).length === 0 ? (
 <p className="text-sm ui-text-muted">{t(`${BASE}.bavEmpty`)}</p>
 ) : (
 <div className="space-y-2">
 {exportData.filter(e => e.pension_participation).map(e => (
 <div key={e.employee_id} className="flex items-center justify-between border rounded px-3 py-2">
 <span className="font-medium">{e.first_name ?? ""} {e.last_name ?? ""}</span>
          <span className="text-sm">{fmt.currency(Math.round((e.pension_employee_contribution ?? 0) * 100))}</span>
 </div>
 ))}
 </div>
 )}
 </div>
 </div>
 </>
 )}
 {/* ===== EXPORT TAB ===== */}
 {activeTab === "export" && (
 <div className="space-y-4">
 <PayrollPanel title={t(`${BASE}.export`)} icon={Download}>
 <form
 onSubmit={(e) => {
 e.preventDefault();
 const fd = new FormData(e.currentTarget);
 const periodId = fd.get("period_id") as string;
 const targetId = fd.get("datev_target_id") as string;
 if (periodId && targetId) runExport(periodId, targetId);
 }}
 className="flex flex-col gap-3 sm:flex-row sm:items-end"
 >
 <label className="flex-1 text-sm">
 <div className="mb-1 text-xs font-medium text-muted-foreground">{t(`${BASE}.exportSection.payPeriod`)}</div>
 <NativeSelect name="period_id" required className="w-full">
 <option value="">{t(`${BASE}.exportSection.pleaseChoose`)}</option>
 {localPeriods
 .filter((p) => p.status === "APPROVED" || p.status === "EXPORTED")
 .map((p) => (
 <option key={p.id} value={p.id}>
 {t(`${BASE}.monthNames.${p.month}`)} {p.year} ({t(`${BASE}.statusLabels.${p.status}`)})
 </option>
 ))}
 </NativeSelect>
 </label>
 <label className="flex-1 text-sm">
 <div className="mb-1 text-xs font-medium text-muted-foreground">{t(`${BASE}.exportSection.datevTarget`)}</div>
 {localDatevTargets.length === 0 ? (
 <p className="text-sm text-muted-foreground">
 {t(`${BASE}.exportSection.noTargets`)}{" "}
 <Link href={Routes.settings.modules.hr.datev} className="underline">
 {t(`${BASE}.exportSection.setupDatev`)}
 </Link>
 </p>
 ) : (
 <NativeSelect name="datev_target_id" required className="w-full">
 <option value="">{t(`${BASE}.exportSection.pleaseChoose`)}</option>
 {localDatevTargets.map((dt) => (
 <option key={dt.id} value={dt.id}>
 {dt.name} ({dt.program})
 </option>
 ))}
 </NativeSelect>
 )}
 </label>
 <Button variant="success" size="sm" type="submit">
 {t(`${BASE}.exportSection.startExport`)}
 </Button>
 </form>
 </PayrollPanel>

 <section className="ui-section space-y-4 p-4" aria-labelledby="payroll-export-validation">
 <div className="flex items-center gap-2">
 <ShieldAlert className="size-4 shrink-0 text-muted-foreground" aria-hidden />
 <h2 id="payroll-export-validation" className="text-sm font-semibold text-[var(--shell-text-primary)]">
 {t(`${BASE}.validation`)}
 </h2>
 </div>
 <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
 {(() => {
 const total = exportData.length || 1;
 const bankOk = exportData.filter((e) => e.bank_iban).length;
 const taxOk = exportData.filter((e) => e.tax_id).length;
 const svOk = exportData.filter((e) => e.social_security_number).length;
 const birthOk = exportData.filter((e) => e.birth_date).length;
 const cards = [
 { key: "bank", label: t(`${BASE}.exportSection.bankAccount`), ok: bankOk },
 { key: "tax", label: t(`${BASE}.exportSection.taxId`), ok: taxOk },
 { key: "sv", label: t(`${BASE}.exportSection.svNumber`), ok: svOk },
 { key: "birth", label: t(`${BASE}.exportSection.birthDate`), ok: birthOk },
 ];
 return cards.map((card) => (
 <ReportingKpiCard
 key={card.key}
 label={card.label}
 value={`${card.ok} / ${exportData.length}`}
 variant={card.ok === exportData.length ? "success" : card.ok / total >= 0.8 ? "warning" : "error"}
 />
 ));
 })()}
 </div>
 </section>

 <PayrollPanel title={t(`${BASE}.export`)} icon={FileSpreadsheet}>
 <PayrollExportRunsBrowseTable
 runs={filteredExportRuns}
 emptyMessage={t(`${BASE}.exportSection.noExports`)}
 displayCurrencyCode={displayCurrencyCode}
 onDownload={downloadExportFile}
 periodFilter={exportPeriodFilter}
 periodFilterOptions={exportPeriodFilterOptions}
 onPeriodFilterChange={setExportPeriodFilter}
 targetFilter={exportTargetFilter}
 targetFilterOptions={exportTargetFilterOptions}
 onTargetFilterChange={setExportTargetFilter}
 statusFilter={exportStatusFilter}
 statusFilterOptions={exportStatusFilterOptions}
 onStatusFilterChange={setExportStatusFilter}
 employeesFilter={exportEmployeesFilter}
 onEmployeesFilterChange={setExportEmployeesFilter}
 rowsFilter={exportRowsFilter}
 onRowsFilterChange={setExportRowsFilter}
 amountFilter={exportAmountFilter}
 amountFilterOptions={exportAmountFilterOptions}
 onAmountFilterChange={setExportAmountFilter}
 createdFilter={exportCreatedFilter}
 createdFilterOptions={exportCreatedFilterOptions}
 onCreatedFilterChange={setExportCreatedFilter}
 />
 <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
 {filteredExportRuns.length} {t(`${BASE}.export`)}
 </p>
 </PayrollPanel>
 </div>
 )}
 </div>
 );
}

function PayrollPanel({
 title,
 icon: Icon,
 children,
}: {
 title: string;
 icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
 children: ReactNode;
}) {
 return (
 <section className="ui-section flex min-w-0 flex-col gap-3 p-4">
 <div className="flex min-w-0 items-center gap-2">
 <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
 <h2 className="truncate text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h2>
 </div>
 <div className="min-w-0 space-y-3">{children}</div>
 </section>
 );
}
