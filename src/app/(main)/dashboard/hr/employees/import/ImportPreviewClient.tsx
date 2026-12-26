"use client";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useActionState, useMemo } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import type { ImportEmployeesState } from "./actions";
import { importEmployeesCsvAction } from "./actions";
function badge(text: string, tone: "ok" | "warn" | "bad") {
 const base = "inline-flex items-center rounded px-2 py-0.5 text-xs font-medium border";
 const cls =
 tone === "ok"
 ? "border-[var(--status-ok-border)] bg-[var(--shell-card-bg)] text-[var(--status-ok-fg)]"
 : tone === "warn"
 ? "border-[var(--status-warn-border)] bg-[var(--shell-card-bg)] text-[var(--status-warn-fg)]"
 : "border-[var(--status-bad-border)] bg-[var(--shell-card-bg)] text-[var(--status-bad-fg)]";
 return <span className={`${base} ${cls}`}>{text}</span>;
}
function pretty(v: string | undefined): string {
 return (v ?? "").trim();
}
const BASE = "dashboard.personnel.hrLegacy.employees.import" as const;
export default function ImportPreviewClient() {
 const { t } = useI18n();
 const [state, formAction, pending] = useActionState<ImportEmployeesState | null, FormData>(importEmployeesCsvAction, null);
 const ok = state?.ok === true;
 const rows = useMemo(() => {
 if (state?.ok) return state.rows;
 return [];
 }, [state]);
 const summary = state?.ok ? state.summary : null;
 const invalidRows = useMemo(() => {
 return rows.filter((r) => !r.can_import).length;
 }, [rows]);
 const customKeys = useMemo(() => {
 const s = new Set<string>();
 for (const r of rows) {
 const raw = r.raw ?? {};
 for (const k of Object.keys(raw)) {
 if (k.startsWith("cf__")) s.add(k);
 }
 }
 return Array.from(s).sort((a, b) => a.localeCompare(b));
 }, [rows]);
 return (
 <div className="space-y-4">
 <div className="flex flex-wrap items-start justify-between gap-3">
 <div>
 <div className="text-sm text-[var(--shell-text-primary)]">{t(`${BASE}.subtitle`)}</div>
 </div>
 <div className="flex flex-wrap gap-2">
 <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/dashboard/hr/employees/template.csv" />}>
 {t(`${BASE}.downloadTemplate`)}
 </Button>
 <div className="w-full basis-full mt-2 text-xs text-[var(--shell-text-secondary)]">
 {t(`${BASE}.excelTemplateRecommended`)}{" "}
 <Link className="underline" href="/dashboard/hr/employees/template-excel.csv">
 {t(`${BASE}.templateCsvExcel`)}
 </Link>
 .
 </div>
 <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/dashboard/hr/employees/template-excel.csv" />}>
 {t(`${BASE}.templateCsvExcel`)}
 </Button>
 </div>
 </div>
 {state && !state.ok ? <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--shell-card-bg)] p-3 text-sm text-[var(--status-bad-fg)]">{state.error}</div> : null}
 {ok && state.message ? <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-3 text-sm text-[var(--shell-text-primary)]">{state.message}</div> : null}
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-3">
 <form action={formAction} className="space-y-3">
 <div>
 <label className="block text-sm font-medium text-[var(--shell-text-primary)]">{t(`${BASE}.csvFile`)}</label>
 <input name="file" type="file" accept=".csv,text/csv" className="mt-1 block w-full text-sm text-[var(--shell-text-primary)]" required />
 </div>
 <div className="flex flex-wrap gap-2">
 <Button variant="outline" size="sm" type="submit" name="intent" value="preview" disabled={pending}>
 {t(`${BASE}.createPreview`)}
 </Button>
 <Button variant="outline" size="sm" type="submit" name="intent" value="apply" disabled={pending || !ok || invalidRows> 0}
 title={invalidRows > 0 ? t(`${BASE}.fixErrorsFirst`) : ""}
 >
 {t(`${BASE}.runImport`)}
 </Button>
 </div>
 <div className="text-xs text-[var(--shell-text-primary)]">
 {t(`${BASE}.requiredColumns`)}
 </div>
 </form>
 </div>
 {ok && summary ? (
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-2">
 <div className="text-sm font-medium text-[var(--shell-text-primary)]">{t(`${BASE}.summary`)}</div>
 <div className="flex flex-wrap gap-2 text-sm text-[var(--shell-text-primary)]">
 {badge(`rows: ${summary.total_rows}`, "ok")}
 {badge(`valid: ${summary.valid_rows}`, summary.invalid_rows === 0 ? "ok" : "warn")}
 {badge(`invalid: ${summary.invalid_rows}`, summary.invalid_rows === 0 ? "ok" : "bad")}
 {badge(`dupes(in file): ${summary.duplicates_in_file}`, summary.duplicates_in_file === 0 ? "ok" : "warn")}
 {badge(`dept create: ${summary.will_create_departments}`, summary.will_create_departments === 0 ? "ok" : "warn")}
 {badge(`loc create: ${summary.will_create_locations}`, summary.will_create_locations === 0 ? "ok" : "warn")}
 {badge(`unresolved mgr: ${summary.unresolved_managers}`, summary.unresolved_managers === 0 ? "ok" : "warn")}
 {typeof summary.upserted === "number" ? badge(`upserted: ${summary.upserted}`, "ok") : null}
 {typeof summary.created_departments === "number" ? badge(`created dept: ${summary.created_departments}`, "ok") : null}
 {typeof summary.created_locations === "number" ? badge(`created loc: ${summary.created_locations}`, "ok") : null}
 {typeof summary.skipped === "number" ? badge(`skipped: ${summary.skipped}`, "ok") : null}
 </div>
 </div>
 ) : null}
 {ok && rows.length > 0 ? (
 <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
 <div className="overflow-x-auto">
 <table className="min-w-[1200px] text-sm">
 <thead className="bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]">
 <tr className="text-left">
 <th className="px-3 py-2 font-medium">{t(`${BASE}.line`)}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrLegacy.employees.table.empNo")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrLegacy.employees.table.name")}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.dept`)}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.loc`)}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.mgrNo`)}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrLegacy.employees.table.active")}</th>
 <th className="px-3 py-2 font-medium">{t(`${BASE}.db`)}</th>
 {customKeys.map((k) => (
 <th key={`h-${k}`} className="px-3 py-2 font-medium whitespace-nowrap">
 {k}
 </th>
 ))}
 <th className="px-3 py-2 font-medium">{t(`${BASE}.issues`)}</th>
 </tr>
 </thead>
 <tbody className="text-[var(--shell-text-primary)]">
 {rows.map((r) => {
 const rowTone = r.can_import ? "bg-[var(--shell-card-bg)]" : "bg-[var(--status-bad-bg)]";
 const deptTone = r.department_status === "MATCH" ? "ok" : r.department_status === "WILL_CREATE" ? "warn" : "ok";
 const locTone = r.location_status === "MATCH" ? "ok" : r.location_status === "WILL_CREATE" ? "warn" : "ok";
 const mgrTone = r.manager_status === "MATCH" ? "ok" : r.manager_status === "MISSING" ? "bad" : "ok";
 return (
 <tr key={`${r.line}-${r.employee_number}`} className={`border-t ${rowTone}`}>
 <td className="px-3 py-2">{r.line}</td>
 <td className="px-3 py-2">{r.employee_number}</td>
 <td className="px-3 py-2">
 {r.last_name}, {r.first_name}
 </td>
 <td className="px-3 py-2">
 <div className="flex items-center gap-2">
 <span>{r.department_name || ""}</span>
 {r.department_name ? badge(r.department_status === "MATCH" ? "match" : "create", deptTone) : badge("empty", "ok")}
 </div>
 </td>
 <td className="px-3 py-2">
 <div className="flex items-center gap-2">
 <span>{r.location_name || ""}</span>
 {r.location_name ? badge(r.location_status === "MATCH" ? "match" : "create", locTone) : badge("empty", "ok")}
 </div>
 </td>
 <td className="px-3 py-2">
 <div className="flex items-center gap-2">
 <span>{r.manager_employee_number || ""}</span>
 {r.manager_employee_number ? badge(r.manager_status === "MATCH" ? "match" : "missing", mgrTone) : badge("empty", "ok")}
 </div>
 </td>
 <td className="px-3 py-2">{r.is_active_parsed === null ? (r.is_active_raw ? "invalid" : "") : r.is_active_parsed ? "1" : "0"}</td>
 <td className="px-3 py-2">{badge(r.exists_in_db ? "update" : "insert", "ok")}</td>
 {customKeys.map((k) => (
 <td key={`${r.line}-${k}`} className="px-3 py-2 whitespace-nowrap">
 {pretty(r.raw?.[k])}
 </td>
 ))}
 <td className="px-3 py-2">
 {r.issues.length === 0 ? (
 <span className="text-[var(--shell-text-primary)]">—</span>
 ) : (
 <ul className="list-disc pl-5 text-[var(--status-bad-fg)]">
 {r.issues.map((it, i) => (
 <li key={`${r.line}-i-${i}`}>{it}</li>
 ))}
 </ul>
 )}
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 {customKeys.length > 0 ? <div className="border-t px-4 py-3 text-xs text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrLegacy.employees.import.customFieldsDetected", { keys: customKeys.join(", ") })}</div> : null}
 </div>
 ) : null}
 </div>
 );
}
