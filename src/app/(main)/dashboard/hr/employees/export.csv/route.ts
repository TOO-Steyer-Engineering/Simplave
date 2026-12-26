import { createClient } from "@/lib/database/server";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { buildEmployeeRegistry, toCsv } from "@/lib/hr/employeeRegistry";
type EmployeeRow = {
 id: string;
 employee_number: string | null;
 first_name: string;
 last_name: string;
 work_email: string | null;
 phone: string | null;
 department_id: string | null;
 location_id: string | null;
 manager_employee_id: string | null;
 status: string;
 job_title: string | null;
 is_active: boolean;
};
type ProfileRow = {
 employee_id: string;
 private_email: string | null;
 mobile_phone: string | null;
 address_line1: string | null;
 address_line2: string | null;
 postal_code: string | null;
 city: string | null;
 country_code: string | null;
 preferred_language: string | null;
};
type EmploymentRow = {
 employee_id: string;
 valid_from: string;
 valid_to: string | null;
 employment_kind: string;
 weekly_hours: string | number | null;
};
type LookupRow = { id: string; name: string };
type CustomFieldRow = { id: string; field_key: string; field_type: string };
type CustomValueRow = {
 record_id: string;
 custom_field_id: string;
 value_text: string | null;
 value_number: string | number | null;
 value_bool: boolean | null;
 value_date: string | null;
 value_json: unknown | null;
};
type RegistryCol = {
 key: string;
 labelKey?: string;
 label?: string;
 kind: "core" | "profile" | "employment" | "custom";
};
function str(v: unknown): string {
 if (v === null || v === undefined) return "";
 return String(v);
}
function getRecordValue(obj: unknown, key: string): string {
 if (!obj || typeof obj !== "object") return "";
 const rec = obj as Record<string, unknown>;
 return str(rec[key]);
}
export async function GET() {
 const supabase = await createClient();
 const {
 data: { user },
 } = await supabase.auth.getUser();
 if (!user) return new Response("Unauthorized", { status: 401 });
 const can = await hasPermission(supabase, "hr.manage");
 if (!can) return new Response("Forbidden", { status: 403 });
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const baseCols = (await buildEmployeeRegistry(supabase)) as unknown as RegistryCol[];
 const { data: employeesData, error: empErr } = await supabase
 .from("employees")
 .select("id,employee_number,first_name,last_name,work_email,phone,department_id,location_id,manager_employee_id,status,job_title,is_active")
 .order("last_name", { ascending: true })
 .order("first_name", { ascending: true });
 if (empErr) return new Response(empErr.message, { status: 500 });
 const employees = (employeesData ?? []) as unknown as EmployeeRow[];
 const employeeIds = employees.map((e) => e.id);
 const [depRes, locRes, mgrRes, profRes, emplRes] = await Promise.all([
 supabase.from("departments").select("id,name"),
 supabase.from("locations").select("id,name"),
 supabase.from("employees").select("id,employee_number").in(
 "id",
 employees.map((e) => e.manager_employee_id).filter(Boolean) as string[],
 ),
 supabase
 .from("employee_profiles")
 .select("employee_id,private_email,mobile_phone,address_line1,address_line2,postal_code,city,country_code,preferred_language")
 .in("employee_id", employeeIds),
 supabase
 .from("employee_employments")
 .select("employee_id,valid_from,valid_to,employment_kind,weekly_hours")
 .in("employee_id", employeeIds)
 .order("valid_from", { ascending: false }),
 ]);
 const depById = new Map<string, string>();
 for (const d of (depRes.data ?? []) as unknown as LookupRow[]) depById.set(d.id, d.name);
 const locById = new Map<string, string>();
 for (const l of (locRes.data ?? []) as unknown as LookupRow[]) locById.set(l.id, l.name);
 const mgrEmpNoById = new Map<string, string>();
 for (const m of (mgrRes.data ?? []) as unknown as Array<{ id: string; employee_number: string | null }>) {
 mgrEmpNoById.set(m.id, m.employee_number ?? "");
 }
 const profByEmpId = new Map<string, ProfileRow>();
 for (const pr of (profRes.data ?? []) as unknown as ProfileRow[]) profByEmpId.set(pr.employee_id, pr);
 const latestEmploymentByEmpId = new Map<string, EmploymentRow>();
 for (const er of (emplRes.data ?? []) as unknown as EmploymentRow[]) {
 if (!latestEmploymentByEmpId.has(er.employee_id)) latestEmploymentByEmpId.set(er.employee_id, er);
 }
 // --- custom fields definitions (auto columns) ---
 const { data: cfData, error: cfErr } = await supabase
 .from("custom_fields")
 .select("id,field_key,field_type")
 .eq("entity_key", "employees")
 .eq("is_active", true);
 if (cfErr) return new Response(cfErr.message, { status: 500 });
 const cfRows = (cfData ?? []) as unknown as CustomFieldRow[];
 const cfById = new Map<string, CustomFieldRow>();
 const cfIdSet = new Set<string>();
 for (const c of cfRows) {
 cfById.set(c.id, c);
 cfIdSet.add(c.id);
 }
 // Ensure export ALWAYS includes cf__<field_key> columns, even if registry doesn't list them yet
 const colKeySet = new Set<string>(baseCols.map((c) => c.key));
 const customCols: RegistryCol[] = [];
 for (const cf of cfRows) {
 const key = "cf__" + cf.field_key;
 if (colKeySet.has(key)) continue;
 customCols.push({ kind: "custom", key, label: key });
 colKeySet.add(key);
 }
 const cols: RegistryCol[] = [...baseCols, ...customCols];
 const header = cols.map((c) => c.labelKey ? t(c.labelKey) : (c.label ?? c.key));
 // --- custom fields values ---
 const customByEmpId = new Map<string, Map<string, string>>();
 if (employeeIds.length > 0 && cfIdSet.size > 0) {
 const { data: vData, error: vErr } = await supabase
 .from("custom_field_values")
 .select("record_id,custom_field_id,value_text,value_number,value_bool,value_date,value_json")
 .in("record_id", employeeIds)
 .in("custom_field_id", Array.from(cfIdSet));
 if (vErr) return new Response(vErr.message, { status: 500 });
 const values = (vData ?? []) as unknown as CustomValueRow[];
 for (const v of values) {
 const cf = cfById.get(v.custom_field_id);
 if (!cf) continue;
 const t = (cf.field_type || "").toLowerCase();
 let out = "";
 if (t === "number") out = v.value_number === null || v.value_number === undefined ? "" : String(v.value_number);
 else if (t === "bool" || t === "boolean") out = v.value_bool === null || v.value_bool === undefined ? "" : v.value_bool ? "true" : "false";
 else if (t === "date") out = v.value_date ?? "";
 else if (t === "json" || t === "jsonb") out = v.value_json ? JSON.stringify(v.value_json) : "";
 else if (t === "multiselect")
 out = Array.isArray(v.value_json) ? (v.value_json as unknown[]).map((x) => String(x)).join(", ") : v.value_json ? String(v.value_json) : "";
 else out = v.value_text ?? "";
 const key = "cf__" + cf.field_key;
 const cur = customByEmpId.get(v.record_id) ?? new Map<string, string>();
 cur.set(key, out);
 customByEmpId.set(v.record_id, cur);
 }
 }
 const rows: string[][] = [];
 rows.push(header);
 for (const e of employees) {
 const prof = profByEmpId.get(e.id) ?? null;
 const empl = latestEmploymentByEmpId.get(e.id) ?? null;
 const custom = customByEmpId.get(e.id) ?? new Map<string, string>();
 const row = cols.map((c) => {
 if (c.kind === "custom") return custom.get(c.key) ?? "";
 if (c.kind === "core") {
 if (c.key === "employee_number") return str(e.employee_number);
 if (c.key === "first_name") return str(e.first_name);
 if (c.key === "last_name") return str(e.last_name);
 if (c.key === "work_email") return str(e.work_email);
 if (c.key === "phone") return str(e.phone);
 if (c.key === "department") return e.department_id ? str(depById.get(e.department_id) ?? "") : "";
 if (c.key === "location") return e.location_id ? str(locById.get(e.location_id) ?? "") : "";
 if (c.key === "manager_employee_number") return e.manager_employee_id ? str(mgrEmpNoById.get(e.manager_employee_id) ?? "") : "";
 if (c.key === "status") return str(e.status);
 if (c.key === "job_title") return str(e.job_title);
 if (c.key === "is_active") return e.is_active ? "true" : "false";
 return "";
 }
 if (c.kind === "profile") {
 if (!prof) return "";
 return getRecordValue(prof, c.key);
 }
 if (c.kind === "employment") {
 if (!empl) return "";
 return getRecordValue(empl, c.key);
 }
 return "";
 });
 rows.push(row);
 }
 const csv = toCsv(rows, ",");
 return new Response("\ufeff" + csv + "\n", {
 status: 200,
 headers: {
 "content-type": "text/csv; charset=utf-8",
 "content-disposition": "attachment; filename=\"employees_export.csv\"",
 },
 });
}
