"use server";
import { createClient } from "@/lib/database/server";
import { buildEmployeeRegistry } from "@/lib/hr/employeeRegistry";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
type CsvRow = Record<string, string>;
export type ImportSummary = {
 total_rows: number;
 valid_rows: number;
 invalid_rows: number;
 duplicates_in_file: number;
 will_create_departments: number;
 will_create_locations: number;
 unresolved_managers: number;
 upserted?: number;
 created_departments?: number;
 created_locations?: number;
 skipped?: number;
};
export type PreviewRow = {
 line: number;
 raw: CsvRow;
 employee_number: string;
 first_name: string;
 last_name: string;
 email: string;
 work_email: string;
 phone: string;
 department_name: string;
 department_status: "EMPTY" | "MATCH" | "WILL_CREATE";
 location_name: string;
 location_status: "EMPTY" | "MATCH" | "WILL_CREATE";
 manager_employee_number: string;
 manager_status: "EMPTY" | "MATCH" | "MISSING";
 status: string;
 is_active_raw: string;
 is_active_parsed: boolean | null;
 exists_in_db: boolean;
 issues: string[];
 can_import: boolean;
};
export type ImportEmployeesState =
 | { ok: false; error: string }
 | {
 ok: true;
 mode: "preview" | "apply";
 rows: PreviewRow[];
 summary: ImportSummary;
 message?: string;
 };
// REGISTRY_CUSTOM_FIELDS_IMPORT
type CustomFieldImportDef = {
 id: string;
 field_key: string;
 field_type: string;
};
async function getTenantIdForSession(
 supabase: Awaited<ReturnType<typeof createClient>>,
 userId: string,
): Promise<string> {
 try {
 const r = await supabase.rpc("current_tenant_id");
 const v = r?.data;
 if (typeof v === "string" && v.length > 0) return v;
 } catch {}
 const pr = await supabase.from("profiles").select("tenant_id").eq("id", userId).maybeSingle();
 const tid = pr?.data?.tenant_id;
 if (typeof tid === "string" && tid.length > 0) return tid;
 throw new Error("Unable to resolve tenant_id for session");
}
function detectDelimiter(sample: string): "," | ";" {
 const s = sample.startsWith("\ufeff") ? sample.slice(1) : sample;
 const lines = s.split("\n");
 let header = "";
 for (const l of lines) {
 const t = l.replaceAll("\r", "");
 if (t.trim() !== "") {
 header = t;
 break;
 }
 }
 if (!header) return ",";
 const count = (delim: "," | ";") => {
 let c = 0;
 let inQuotes = false;
 for (let i = 0; i < header.length; i++) {
 const ch = header[i];
 if (inQuotes) {
 if (ch === "\"") {
 const next = header[i + 1];
 if (next === "\"") i++;
 else inQuotes = false;
 }
 continue;
 }
 if (ch === "\"") {
 inQuotes = true;
 continue;
 }
 if (ch === delim) c++;
 }
 return c;
 };
 const commas = count(",");
 const semis = count(";");
 return semis > commas ? ";" : ",";
}
function parseCsv(text: string): string[][] {
 const input = text.startsWith("\ufeff") ? text.slice(1) : text;
 const delimiter = detectDelimiter(input);
 const rows: string[][] = [];
 let row: string[] = [];
 let cell = "";
 let inQuotes = false;
 const pushCell = () => {
 row.push(cell);
 cell = "";
 };
 const pushRow = () => {
 rows.push(row);
 row = [];
 };
 for (let i = 0; i < input.length; i++) {
 const ch = input[i];
 if (inQuotes) {
 if (ch === "\"") {
 const next = input[i + 1];
 if (next === "\"") {
 cell += "\"";
 i++;
 } else {
 inQuotes = false;
 }
 } else {
 cell += ch;
 }
 continue;
 }
 if (ch === "\"") {
 inQuotes = true;
 continue;
 }
 if (ch === delimiter) {
 pushCell();
 continue;
 }
 if (ch === "\n") {
 pushCell();
 pushRow();
 continue;
 }
 if (ch === "\r") continue;
 cell += ch;
 }
 pushCell();
 pushRow();
 while (rows.length > 0 && rows[rows.length - 1].every((c) => (c ?? "").trim() === "")) {
 rows.pop();
 }
 return rows;
}
type RegistryCol = { key: string; labelKey?: string; label?: string };
function normHeader(h: string): string {
 return (h ?? "")
 .trim()
 .toLowerCase()
 .replaceAll(" ", "_");
}
function buildHeaderAliasMap(
 cols: RegistryCol[],
 t: (key: string) => string,
): Map<string, string> {
 const m = new Map<string, string>();
 for (const c of cols) {
 const key = String(c.key || "").trim();
 if (key) m.set(normHeader(key), key);
 if (c.labelKey) m.set(normHeader(t(c.labelKey)), key);
 const label = String(c.label || "").trim();
 if (label) m.set(normHeader(label), key);
 }
 return m;
}
function getCell(row: CsvRow, key: string): string {
 return (row[key] ?? "").trim();
}
function parseBool01(v: string): boolean | null {
 const t = v.trim().toLowerCase();
 if (!t) return null;
 if (t === "1" || t === "true" || t === "yes" || t === "ja") return true;
 if (t === "0" || t === "false" || t === "no" || t === "nein") return false;
 return null;
}
type RoleJoinRow = { roles: { name: string }[] | null };
type DeptRow = { id: string; name: string | null };
type LocRow = { id: string; name: string | null };
type EmpMini = { id: string; employee_number: string | null };
async function ensureCanWrite(
 supabase: Awaited<ReturnType<typeof createClient>>,
 userId: string,
 t: (key: string, vars?: Record<string, string | number>) => string,
) {
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", userId);
 if (roleRes.error) return { ok: false as const, error: roleRes.error.message };
 const roleRows = (roleRes.data ?? []) as unknown as RoleJoinRow[];
 const roleNames = roleRows.flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canWrite = roleNames.includes("admin") || roleNames.includes("hr") || roleNames.includes("office");
 if (!canWrite) return { ok: false as const, error: t("api.errors.accessDeniedRoles") };
 return { ok: true as const };
}
async function loadLookups(supabase: Awaited<ReturnType<typeof createClient>>) {
 const [deptRes, locRes, empRes] = await Promise.all([
 supabase.from("departments").select("id,name"),
 supabase.from("locations").select("id,name"),
 supabase.from("hr_core_employees").select("id,employee_number"),
 ]);
 if (deptRes.error) throw new Error(deptRes.error.message);
 if (locRes.error) throw new Error(locRes.error.message);
 if (empRes.error) throw new Error(empRes.error.message);
 const depts = (deptRes.data ?? []) as unknown as DeptRow[];
 const locs = (locRes.data ?? []) as unknown as LocRow[];
 const emps = (empRes.data ?? []) as unknown as EmpMini[];
 const deptByName = new Map<string, string>();
 for (const d of depts) {
 const n = (d.name ?? "").trim();
 if (n) deptByName.set(n.toLowerCase(), d.id);
 }
 const locByName = new Map<string, string>();
 for (const l of locs) {
 const n = (l.name ?? "").trim();
 if (n) locByName.set(n.toLowerCase(), l.id);
 }
 const empByNumber = new Map<string, string>();
 for (const e of emps) {
 const n = (e.employee_number ?? "").trim();
 if (n) empByNumber.set(n, e.id);
 }
 return { deptByName, locByName, empByNumber };
}
function matrixToRows(matrix: string[][], aliasMap?: Map<string, string>): { header: string[]; rows: CsvRow[]; error?: string; errorKey?: string; errorVars?: Record<string, string> } {
 if (matrix.length < 2) return { header: [], rows: [], errorKey: "api.errors.csvNoDataRows" };
 const header = matrix[0].map((h) => {
 const nh = normHeader(h);
 if (aliasMap && aliasMap.has(nh)) return aliasMap.get(nh) as string;
 return nh;
 });
 const rows: CsvRow[] = [];
 for (let i = 1; i < matrix.length; i++) {
 const line = matrix[i];
 const obj: CsvRow = {};
 for (let j = 0; j < header.length; j++) {
 const k = header[j] ?? "";
 if (!k) continue;
 obj[k] = (line[j] ?? "").trim();
 }
 rows.push(obj);
 }
 const requiredHeaders = ["employee_number", "first_name", "last_name"];
 for (const h of requiredHeaders) {
 if (!header.includes(h)) return { header, rows: [], errorKey: "api.errors.missingColumn", errorVars: { column: h } };
 }
 return { header, rows };
}
function buildPreview(args: {
 csvRows: CsvRow[];
 deptByName: Map<string, string>;
 locByName: Map<string, string>;
 empByNumber: Map<string, string>;
 t: (key: string) => string;
}): { rows: PreviewRow[]; summary: ImportSummary } {
 const { csvRows, deptByName, locByName, empByNumber, t } = args;
 const fileCountByNumber = new Map<string, number>();
 for (const r of csvRows) {
 const n = getCell(r, "employee_number");
 if (!n) continue;
 fileCountByNumber.set(n, (fileCountByNumber.get(n) ?? 0) + 1);
 }
 let duplicatesInFile = 0;
 for (const [, c] of fileCountByNumber) if (c > 1) duplicatesInFile += 1;
 let willCreateDept = 0;
 let willCreateLoc = 0;
 let unresolvedMgr = 0;
 const rows: PreviewRow[] = csvRows.map((r, idx) => {
 const line = idx + 2;
 const employee_number = getCell(r, "employee_number");
 const first_name = getCell(r, "first_name");
 const last_name = getCell(r, "last_name");
 const email = getCell(r, "email");
 const work_email = getCell(r, "work_email");
 const phone = getCell(r, "phone");
 const department_name = getCell(r, "department_name");
 const location_name = getCell(r, "location_name");
 const manager_employee_number = getCell(r, "manager_employee_number");
 const status = getCell(r, "status") || "ACTIVE";
 const is_active_raw = getCell(r, "is_active");
 const is_active_parsed = parseBool01(is_active_raw);
 const issues: string[] = [];
 if (!employee_number) issues.push(t("api.errors.import.issues.employeeNumberMissing"));
 if (!first_name) issues.push(t("api.errors.import.issues.firstNameMissing"));
 if (!last_name) issues.push(t("api.errors.import.issues.lastNameMissing"));
 if (employee_number && (fileCountByNumber.get(employee_number) ?? 0) > 1) {
 issues.push(t("api.errors.import.issues.employeeNumberDuplicate"));
 }
 let department_status: PreviewRow["department_status"] = "EMPTY";
 if (department_name) {
 if (deptByName.has(department_name.toLowerCase())) department_status = "MATCH";
 else {
 department_status = "WILL_CREATE";
 willCreateDept++;
 }
 }
 let location_status: PreviewRow["location_status"] = "EMPTY";
 if (location_name) {
 if (locByName.has(location_name.toLowerCase())) location_status = "MATCH";
 else {
 location_status = "WILL_CREATE";
 willCreateLoc++;
 }
 }
 let manager_status: PreviewRow["manager_status"] = "EMPTY";
 if (manager_employee_number) {
 if (empByNumber.has(manager_employee_number)) manager_status = "MATCH";
 else {
 manager_status = "MISSING";
 unresolvedMgr++;
 issues.push(t("api.errors.import.issues.managerNotFound"));
 }
 }
 if (is_active_raw && is_active_parsed === null) {
 issues.push(t("api.errors.import.issues.isActiveInvalid"));
 }
 const exists_in_db = employee_number ? empByNumber.has(employee_number) : false;
 const can_import = issues.length === 0;
 return {
 raw: r,
 line,
 employee_number,
 first_name,
 last_name,
 email,
 work_email,
 phone,
 department_name,
 department_status,
 location_name,
 location_status,
 manager_employee_number,
 manager_status,
 status,
 is_active_raw,
 is_active_parsed,
 exists_in_db,
 issues,
 can_import,
 };
 });
 const total_rows = rows.length;
 const valid_rows = rows.filter((r) => r.can_import).length;
 const invalid_rows = total_rows - valid_rows;
 return {
 rows,
 summary: {
 total_rows,
 valid_rows,
 invalid_rows,
 duplicates_in_file: duplicatesInFile,
 will_create_departments: willCreateDept,
 will_create_locations: willCreateLoc,
 unresolved_managers: unresolvedMgr,
 },
 };
}
function isoDateMaybe(raw: string): string {
 const t = (raw ?? "").trim();
 if (!t) return "";
 return t.length >= 10 ? t.slice(0, 10) : t;
}
function parseNumberLoose(raw: string): number | null {
 const t = (raw ?? "").trim();
 if (!t) return null;
 // allow "12,34" as decimal
 const norm = t.replace(",", ".");
 const n = Number(norm);
 return Number.isFinite(n) ? n : null;
}
function parseBoolLoose(raw: string): boolean | null {
 const v = (raw ?? "").trim().toLowerCase();
 if (!v) return null;
 if (["1", "true", "yes", "y", "on", "ja"].includes(v)) return true;
 if (["0", "false", "no", "n", "off", "nein"].includes(v)) return false;
 return null;
}
async function applyImport(args: {
 supabase: Awaited<ReturnType<typeof createClient>>;
 deptByName: Map<string, string>;
 locByName: Map<string, string>;
 empByNumber: Map<string, string>;
 previewRows: PreviewRow[];
}) {
 const { supabase, deptByName, locByName, empByNumber, previewRows } = args;
 let createdDept = 0;
 let createdLoc = 0;
 // Collect only from rows that will actually be imported (can_import)
 const customValueStaging: Array<{ employee_number: string; field_key: string; raw: string }> = [];
 for (const r of previewRows) {
 if (!r.can_import) continue;
 // Create depts/locs if required
 if (r.department_status === "WILL_CREATE" && r.department_name) {
 const key = r.department_name.toLowerCase();
 if (!deptByName.has(key)) {
 const ins = await supabase.from("departments").insert({ name: r.department_name }).select("id").single();
 if (ins.error) return { ok: false as const, error: ins.error.message };
 if (ins.data?.id) {
 deptByName.set(key, ins.data.id as string);
 createdDept++;
 }
 }
 }
 if (r.location_status === "WILL_CREATE" && r.location_name) {
 const key = r.location_name.toLowerCase();
 if (!locByName.has(key)) {
 const ins = await supabase.from("locations").insert({ name: r.location_name }).select("id").single();
 if (ins.error) return { ok: false as const, error: ins.error.message };
 if (ins.data?.id) {
 locByName.set(key, ins.data.id as string);
 createdLoc++;
 }
 }
 }
 // Capture dynamic registry custom fields (cf__<field_key>)
 try {
 const empNo = String(r.employee_number ?? "").trim();
 const rawRow = r.raw;
 if (empNo && rawRow) {
 for (const k of Object.keys(rawRow)) {
 if (!k.startsWith("cf__")) continue;
 const fieldKey = k.slice(4);
 if (!fieldKey) continue;
 const rv = rawRow[k];
 const raw = rv === null || rv === undefined ? "" : String(rv).trim();
 if (raw.length > 0) customValueStaging.push({ employee_number: empNo, field_key: fieldKey, raw });
 }
 }
 } catch {}
 }
 const upserts: Record<string, unknown>[] = [];
 let skipped = 0;
 // Load cost center lookup for import
 let ccByName = new Map<string, string>();
 try {
 const { data: ccData } = await supabase.from("cost_centers").select("id,name");
 for (const c of (ccData ?? []) as unknown as Array<{ id: string; name: string | null }>) {
 const n = (c.name ?? "").trim();
 if (n) ccByName.set(n.toLowerCase(), c.id);
 }
 } catch {}
 for (const r of previewRows) {
 if (!r.can_import) {
 skipped++;
 continue;
 }
 const raw = r.raw;
 const deptId = r.department_name ? deptByName.get(r.department_name.toLowerCase()) ?? null : null;
 const locId = r.location_name ? locByName.get(r.location_name.toLowerCase()) ?? null : null;
 const mgrId = r.manager_employee_number ? empByNumber.get(r.manager_employee_number) ?? null : null;
 const isActive = r.is_active_parsed ?? true;
 const costCenterName = getCell(raw, "cost_center");
 const costCenterId = costCenterName ? ccByName.get(costCenterName.toLowerCase()) ?? null : null;
 const rec: Record<string, unknown> = {
 employee_number: r.employee_number,
 first_name: r.first_name,
 last_name: r.last_name,
 email: r.email || null,
 work_email: r.work_email || null,
 phone: r.phone || null,
 department_id: deptId,
 location_id: locId,
 manager_employee_id: mgrId,
 status: r.status || "ACTIVE",
 is_active: isActive,
 };
 // Optional core fields from CSV (only set if column present and non-empty)
 const optText = (key: string) => { const v = getCell(raw, key); if (v) rec[key] = v; };
 const optBool = (key: string) => { const v = getCell(raw, key); const b = parseBoolLoose(v); if (b !== null) rec[key] = b; };
 const optNum = (key: string) => { const v = getCell(raw, key); const n = parseNumberLoose(v); if (n !== null) rec[key] = n; };
 const optDate = (key: string) => { const v = getCell(raw, key); const d = isoDateMaybe(v); if (d) rec[key] = d; };
 optText("code");
 if (costCenterId) rec.cost_center_id = costCenterId;
 optDate("birth_date");
 optText("nationality");
 // Social Security & Tax
 optText("social_security_number");
 optText("tax_id");
 optText("tax_class");
 optBool("church_tax");
 optText("health_insurance_type");
 optText("health_insurance_name");
 optText("health_insurance_number");
 optNum("children_count");
 // Bank
 optText("bank_iban");
 optText("bank_bic");
 optText("bank_name");
 optText("bank_account_holder");
 // VWL
 optBool("vwl_participation");
 optNum("vwl_employer_amount");
 optNum("vwl_employee_amount");
 optText("vwl_contract_number");
 optText("vwl_bank_name");
 // Pension
 optBool("pension_participation");
 optNum("pension_employee_contribution");
 // Company Car
 optBool("company_car");
 optText("company_car_type");
 optText("company_car_license_plate");
 optText("company_car_taxation_method");
 optNum("company_car_list_price");
 optNum("company_car_distance_km");
 upserts.push(rec);
 }
 let upserted = 0;
 if (upserts.length > 0) {
 const up = await supabase.from("hr_core_employees").upsert(upserts, { onConflict: "tenant_id,employee_number" });
 if (up.error) return { ok: false as const, error: up.error.message };
 // --- registry custom fields import: write custom_field_values for cf__* columns ---
 if (customValueStaging.length > 0) {
 const {
 data: { user: u2 },
 } = await supabase.auth.getUser();
 if (u2?.id) {
 const tenantId = await getTenantIdForSession(supabase, u2.id);
 const { data: cfData, error: cfErr } = await supabase
 .from("custom_fields")
 .select("id,field_key,field_type")
 .eq("tenant_id", tenantId)
 .eq("entity_key", "hr_core_employees")
 .eq("is_active", true);
 if (cfErr) throw cfErr;
 const defs = (cfData ?? []) as unknown as CustomFieldImportDef[];
 const defByKey = new Map<string, CustomFieldImportDef>();
 for (const d of defs) defByKey.set(String(d.field_key), d);
 const employeeNos = Array.from(new Set(customValueStaging.map((x) => x.employee_number))).filter(Boolean);
 if (employeeNos.length > 0) {
 const { data: empRows, error: empMapErr } = await supabase
 .from("hr_core_employees")
 .select("id,employee_number")
 .eq("tenant_id", tenantId)
 .in("employee_number", employeeNos);
 if (empMapErr) throw empMapErr;
 const idByNo = new Map<string, string>();
 for (const r of (empRows ?? []) as unknown as Array<{ id: string; employee_number: string | null }>) {
 if (r.employee_number) idByNo.set(String(r.employee_number), String(r.id));
 }
 const inserts: Array<{
 tenant_id: string;
 custom_field_id: string;
 record_id: string;
 value_text: string | null;
 value_number: number | null;
 value_bool: boolean | null;
 value_date: string | null;
 value_json: unknown | null;
 }> = [];
 const touchedRecordIds = new Set<string>();
 const touchedCfIds = new Set<string>();
 for (const item of customValueStaging) {
 const recordId = idByNo.get(item.employee_number);
 if (!recordId) continue;
 const def = defByKey.get(item.field_key);
 if (!def) continue;
 const t = String(def.field_type || "").toLowerCase();
 const raw = item.raw;
 let value_text: string | null = null;
 let value_number: number | null = null;
 let value_bool: boolean | null = null;
 let value_date: string | null = null;
 let value_json: unknown | null = null;
 if (t === "number") {
 value_number = parseNumberLoose(raw);
 } else if (t === "bool" || t === "boolean") {
 value_bool = parseBoolLoose(raw);
 } else if (t === "date") {
 const d = isoDateMaybe(raw);
 value_date = d ? d : null;
 } else if (t === "json" || t === "jsonb") {
 try {
 value_json = JSON.parse(raw) as unknown;
 } catch {
 // fallback: store as text if invalid JSON
 value_text = raw;
 }
 } else if (t === "multiselect") {
 value_json = raw.split(",").map((x) => x.trim()).filter(Boolean);
 } else {
 value_text = raw;
 }
 inserts.push({
 tenant_id: tenantId,
 custom_field_id: String(def.id),
 record_id: recordId,
 value_text,
 value_number,
 value_bool,
 value_date,
 value_json,
 });
 touchedRecordIds.add(recordId);
 touchedCfIds.add(String(def.id));
 }
 if (inserts.length > 0) {
 await supabase
 .from("custom_field_values")
 .delete()
 .eq("tenant_id", tenantId)
 .in("record_id", Array.from(touchedRecordIds))
 .in("custom_field_id", Array.from(touchedCfIds));
 const { error: insErr } = await supabase.from("custom_field_values").insert(inserts);
 if (insErr) throw insErr;
 }
 }
 }
 }
 // --- end registry custom fields import ---
 upserted = upserts.length;
 }
 return {
 ok: true as const,
 upserted,
 created_departments: createdDept,
 created_locations: createdLoc,
 skipped,
 };
}
export async function importEmployeesCsvAction(
 _prev: ImportEmployeesState | null,
 formData: FormData,
): Promise<ImportEmployeesState> {
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 const {
 data: { user },
 error: userErr,
 } = await supabase.auth.getUser();
 if (userErr || !user) return { ok: false, error: t("api.errors.notLoggedIn") };
 const roleOk = await ensureCanWrite(supabase, user.id, t);
 if (!roleOk.ok) return { ok: false, error: roleOk.error };
 const intentRaw = formData.get("intent");
 const intent = typeof intentRaw === "string" ? intentRaw : "preview";
 const file = formData.get("file");
 if (!(file instanceof File)) return { ok: false, error: t("api.errors.pleaseChooseCsv") };
 const raw = await file.text();
 const matrix = parseCsv(raw);
 // registry columns -> header aliases (optional, keeps existing behavior)
 let aliasMap: Map<string, string> | undefined;
 try {
 const reg = await buildEmployeeRegistry(supabase);
 aliasMap = buildHeaderAliasMap(reg as unknown as RegistryCol[], t);
 } catch {
 aliasMap = undefined;
 }
 const conv = matrixToRows(matrix, aliasMap);
 if (conv.errorKey) return { ok: false, error: t(conv.errorKey, conv.errorVars as Record<string, string | number>) };
 if (conv.error) return { ok: false, error: conv.error };
 let lookups: Awaited<ReturnType<typeof loadLookups>>;
 try {
 lookups = await loadLookups(supabase);
 } catch (e) {
 return { ok: false, error: e instanceof Error ? e.message : "Lookup fehlgeschlagen" };
 }
 const preview = buildPreview({
 csvRows: conv.rows,
 deptByName: lookups.deptByName,
 locByName: lookups.locByName,
 empByNumber: lookups.empByNumber,
 t,
 });
 if (intent === "apply") {
 const applied = await applyImport({
 supabase,
 deptByName: lookups.deptByName,
 locByName: lookups.locByName,
 empByNumber: lookups.empByNumber,
 previewRows: preview.rows,
 });
 if (!applied.ok) return { ok: false, error: applied.error };
 return {
 ok: true,
 mode: "apply",
 rows: preview.rows,
 summary: {
 ...preview.summary,
 upserted: applied.upserted,
 created_departments: applied.created_departments,
 created_locations: applied.created_locations,
 skipped: applied.skipped,
 },
 message: t("api.messages.importComplete"),
 };
 }
 return {
 ok: true,
 mode: "preview",
 rows: preview.rows,
 summary: preview.summary,
 message: t("api.messages.previewCreated"),
 };
}
