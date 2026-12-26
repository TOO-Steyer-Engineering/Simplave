"use client";
import { Button } from "@/components/ui/button";
import { useState, useCallback, useMemo } from "react";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { useT } from "@/i18n/useT";
type CatalogItem = { id: string; name: string; category: string };
type Employee = { id: string; first_name: string; last_name: string; employee_number: string };
type ParsedRow = {
 lineNum: number;
 employee_number: string;
 qualification_name: string;
 status: string;
 acquired_at: string;
 expires_at: string;
 certificate_number: string;
 // Resolved
 employee_id: string | null;
 qualification_id: string | null;
 error: string | null;
};
type ImportResult = {
 inserted: number;
 skipped: number;
 errors: string[];
};
const VALID_STATUSES = ["VALID", "EXPIRING", "EXPIRED", "PENDING"];
export function QualImportClient({
 catalog,
 employees,
}: {
 catalog: CatalogItem[];
 employees: Employee[];
}) {
 const t = useT();
 const [rawCsv, setRawCsv] = useState("");
 const [parsed, setParsed] = useState<ParsedRow[]>([]);
 const [result, setResult] = useState<ImportResult | null>(null);
 const [importing, setImporting] = useState(false);
 const [step, setStep] = useState<"upload" | "preview" | "done">("upload");
 const empByNumber = useMemo(() => new Map(employees.map((e) => [e.employee_number, e])), [employees]);
 const qualByName = useMemo(() => new Map(catalog.map((q) => [q.name.toLowerCase().trim(), q])), [catalog]);
 const parseCsv = useCallback(
 (csv: string) => {
 const lines = csv.trim().split("\n");
 if (lines.length < 2) {
 setParsed([]);
 return;
 }
 // Skip header
 const rows: ParsedRow[] = [];
 for (let i = 1; i < lines.length; i++) {
 const cols = lines[i].split(";").map((c) => c.trim().replace(/^"|"$/g, ""));
 if (cols.length < 3 || cols.every((c) => !c)) continue;
 const [empNum, qualName, status, acquiredAt, expiresAt, certNum] = cols;
 let error: string | null = null;
 const emp = empByNumber.get(empNum);
 const qual = qualByName.get((qualName || "").toLowerCase().trim());
 if (!emp) error = t("dashboard.personnel.hrPlus.qualifications.import.errors.employeeNotFound", { empNum });
 else if (!qual) error = t("dashboard.personnel.hrPlus.qualifications.import.errors.qualificationNotFound", { name: qualName || "" });
 else if (!VALID_STATUSES.includes(status?.toUpperCase())) error = t("dashboard.personnel.hrPlus.qualifications.import.errors.invalidStatus", { status: status || "" });
 rows.push({
 lineNum: i + 1,
 employee_number: empNum || "",
 qualification_name: qualName || "",
 status: (status || "").toUpperCase(),
 acquired_at: acquiredAt || "",
 expires_at: expiresAt || "",
 certificate_number: certNum || "",
 employee_id: emp?.id ?? null,
 qualification_id: qual?.id ?? null,
 error,
 });
 }
 setParsed(rows);
 },
 [empByNumber, qualByName, t]
 );
 function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
 const file = e.target.files?.[0];
 if (!file) return;
 const reader = new FileReader();
 reader.onload = (ev) => {
 const text = ev.target?.result as string;
 setRawCsv(text);
 parseCsv(text);
 setStep("preview");
 };
 reader.readAsText(file, "UTF-8");
 }
 async function executeImport() {
 const valid = parsed.filter((r) => !r.error && r.employee_id && r.qualification_id);
 if (valid.length === 0) return;
 const supabase = createSupabaseClient();
 setImporting(true);
 const errors: string[] = [];
 let inserted = 0;
 for (const row of valid) {
 const { error } = await supabase.from("hr_plus_employee_qualifications").upsert(
 {
 employee_id: row.employee_id!,
 qualification_id: row.qualification_id!,
 status: row.status,
 acquired_at: row.acquired_at || null,
 expires_at: row.expires_at || null,
 certificate_number: row.certificate_number || null,
 },
 { onConflict: "employee_id,qualification_id" }
 );
 if (error) {
 errors.push(t("dashboard.personnel.hrPlus.qualifications.errorRowPrefix", { lineNum: row.lineNum }) + " " + error.message);
 } else {
 inserted++;
 }
 }
 setResult({
 inserted,
 skipped: parsed.filter((r) => r.error).length,
 errors,
 });
 setStep("done");
 setImporting(false);
 }
 const validCount = parsed.filter((r) => !r.error).length;
 const errorCount = parsed.filter((r) => r.error).length;
 return (
 <div className="space-y-4">
 {step === "upload" && (
 <div className="ui-section p-5">
 <label className="block">
 <span className="text-sm font-medium">{t("dashboard.personnel.hrPlus.qualifications.importChooseFile")}</span>
 <input
 type="file"
 accept=".csv,text/csv"
 onChange={handleFileUpload}
 className="mt-2 block w-full text-sm text-[var(--shell-text-muted)] file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:ui-surface-brand-tint file:text-company-primary hover:file:bg-[var(--theme-badge-soft-bg)]"
 />
 </label>
 </div>
 )}
 {step === "preview" && (
 <>
 <div className="flex items-center justify-between">
 <div className="text-sm">
 {t("dashboard.personnel.hrPlus.qualifications.importPreviewRows", { count: parsed.length })} &nbsp;|&nbsp;
 <span className="text-[var(--status-ok-fg)] font-medium">{validCount} {t("dashboard.personnel.hrPlus.qualifications.importPreviewValid")}</span> &nbsp;|&nbsp;
 <span className="text-[var(--status-bad-fg)] font-medium">{errorCount} {t("dashboard.personnel.hrPlus.qualifications.importPreviewErrors")}</span>
 </div>
 <div className="flex gap-2">
 <Button variant="outline" size="sm" onClick={() => { setStep("upload"); setParsed([]); setRawCsv(""); }}>
 {t("dashboard.personnel.hrPlus.qualifications.importReset")}
 </Button>
 <Button variant="default" size="sm" onClick={executeImport} disabled={importing || validCount === 0}>
 {importing ? t("dashboard.personnel.hrPlus.qualifications.importExecuting") : t("dashboard.personnel.hrPlus.qualifications.importExecute", { count: validCount })}
 </Button>
 </div>
 </div>
 <div className="ui-section overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr>
 <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrPlus.qualifications.importRow")}</th>
 <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrPlus.qualifications.importHeaderEmployeeNumber")}</th>
 <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrPlus.qualifications.importQualification")}</th>
 <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrPlus.qualifications.importStatus")}</th>
 <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrPlus.qualifications.importAcquired")}</th>
 <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrPlus.qualifications.importValidUntil")}</th>
 <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrPlus.qualifications.importHeaderCertificateNumber")}</th>
 <th className="px-3 py-2 text-left font-medium">{t("dashboard.personnel.hrPlus.qualifications.importResult")}</th>
 </tr>
 </thead>
 <tbody className="divide-y">
 {parsed.map((row) => (
 <tr key={row.lineNum} className={row.error ? "bg-[var(--status-bad-bg)]" : "hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800"}>
 <td className="px-3 py-2 text-[var(--shell-text-muted)]">{row.lineNum}</td>
 <td className="px-3 py-2">{row.employee_number}</td>
 <td className="px-3 py-2">{row.qualification_name}</td>
 <td className="px-3 py-2">
 <span className={`rounded px-1.5 py-0.5 text-xs ${
 row.status === "VALID" ? "ui-status ui-status--ok" :
 row.status === "EXPIRED" ? "ui-status ui-status--bad" :
 row.status === "EXPIRING" ? "ui-status ui-status--warn" :
 "bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]"
 }`}>
 {row.status}
 </span>
 </td>
 <td className="px-3 py-2">{row.acquired_at || "—"}</td>
 <td className="px-3 py-2">{row.expires_at || "—"}</td>
 <td className="px-3 py-2">{row.certificate_number || "—"}</td>
 <td className="px-3 py-2">
 {row.error ? (
 <span className="text-[var(--status-bad-fg)] text-xs">{row.error}</span>
 ) : (
 <span className="text-[var(--status-ok-fg)] text-xs">{t("dashboard.personnel.hrPlus.qualifications.importResultOk")}</span>
 )}
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 </>
 )}
 {step === "done" && result && (
 <div className="ui-section p-5 space-y-3">
 <h2 className="font-medium text-lg">{t("dashboard.personnel.hrPlus.qualifications.importDone")}</h2>
 <div className="text-sm space-y-1">
 <div className="text-[var(--status-ok-fg)]">{t("dashboard.personnel.hrPlus.qualifications.importInserted", { count: result.inserted })}</div>
 <div className="text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.qualifications.importSkipped", { count: result.skipped })}</div>
 {result.errors.length > 0 && (
 <div className="text-[var(--status-bad-fg)] mt-2">
 <div className="font-medium">{t("dashboard.personnel.hrPlus.qualifications.importErrors")}</div>
 {result.errors.map((err, i) => (
 <div key={i} className="ml-2">{err}</div>
 ))}
 </div>
 )}
 </div>
 <div className="flex gap-2 pt-2">
 <Button variant="outline" size="sm" onClick={() => { setStep("upload"); setParsed([]); setRawCsv(""); setResult(null); }}>
 {t("dashboard.personnel.hrPlus.qualifications.importStartNew")}
 </Button>
 <Button variant="default" size="sm" nativeButton={false} render={<a href="/dashboard/hr/hr-plus-qualifications" />}>
 {t("dashboard.personnel.hrPlus.qualifications.importBackToQuals")}
 </Button>
 </div>
 </div>
 )}
 </div>
 );
}
