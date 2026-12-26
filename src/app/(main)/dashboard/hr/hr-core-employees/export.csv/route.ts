import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { buildEmployeeRegistry, toCsv } from "@/lib/hr/employeeRegistry";
type RoleJoinRow = { roles: { name: string }[] | null };
function flattenRoleNames(rows: RoleJoinRow[] | null | undefined): string[] {
 const rr = (rows ?? []) as RoleJoinRow[];
 return rr.flatMap((r) => r.roles ?? []).map((x) => x.name);
}
type EmployeeRow = {
 id: string;
 employee_number: string | null;
 code: string | null;
 first_name: string;
 last_name: string;
 email: string | null;
 work_email: string | null;
 phone: string | null;
 department_id: string | null;
 location_id: string | null;
 cost_center_id: string | null;
 manager_employee_id: string | null;
 status: string;
 job_title: string | null;
 is_active: boolean;
 // Personal / Payroll
 birth_date: string | null;
 nationality: string | null;
 // Social Security & Tax
 social_security_number: string | null;
 tax_id: string | null;
 tax_class: string | null;
 church_tax: boolean;
 health_insurance_type: string | null;
 health_insurance_name: string | null;
 health_insurance_number: string | null;
 children_count: number | null;
 // Bank
 bank_iban: string | null;
 bank_bic: string | null;
 bank_name: string | null;
 bank_account_holder: string | null;
 // VWL
 vwl_participation: boolean;
 vwl_employer_amount: number | null;
 vwl_employee_amount: number | null;
 vwl_contract_number: string | null;
 vwl_bank_name: string | null;
 // Pension
 pension_participation: boolean;
 pension_employee_contribution: number | null;
 // Company Car
 company_car: boolean;
 company_car_type: string | null;
 company_car_license_plate: string | null;
 company_car_taxation_method: string | null;
 company_car_list_price: number | null;
 company_car_distance_km: number | null;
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
 pay_type: string | null;
 hourly_rate: number | null;
 monthly_salary: number | null;
 is_limited_term: boolean;
 contract_end_date: string | null;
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
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 const {
 data: { user },
 } = await supabase.auth.getUser();
 if (!user) return new Response("Unauthorized", { status: 401 });
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = flattenRoleNames(roleRes.data as unknown as RoleJoinRow[]);
 const can = roleNames.includes("admin") || roleNames.includes("hr") || roleNames.includes("office");
 if (!can) return new Response("Forbidden", { status: 403 });
 const baseCols = (await buildEmployeeRegistry(supabase)) as unknown as RegistryCol[];
 const { data: employeesData, error: empErr } = await supabase
 .from("hr_core_employees")
 .select("id,employee_number,code,first_name,last_name,email,work_email,phone,department_id,location_id,cost_center_id,manager_employee_id,status,job_title,is_active,birth_date,nationality,social_security_number,tax_id,tax_class,church_tax,health_insurance_type,health_insurance_name,health_insurance_number,children_count,bank_iban,bank_bic,bank_name,bank_account_holder,vwl_participation,vwl_employer_amount,vwl_employee_amount,vwl_contract_number,vwl_bank_name,pension_participation,pension_employee_contribution,company_car,company_car_type,company_car_license_plate,company_car_taxation_method,company_car_list_price,company_car_distance_km")
 .order("last_name", { ascending: true })
 .order("first_name", { ascending: true });
 if (empErr) return new Response(empErr.message, { status: 500 });
 const employees = (employeesData ?? []) as unknown as EmployeeRow[];
 const employeeIds = employees.map((e) => e.id);
 const [depRes, locRes, ccRes, mgrRes, profRes, emplRes] = await Promise.all([
 supabase.from("departments").select("id,name"),
 supabase.from("locations").select("id,name"),
 supabase.from("cost_centers").select("id,name"),
 supabase.from("hr_core_employees").select("id,employee_number").in(
 "id",
 employees.map((e) => e.manager_employee_id).filter(Boolean) as string[],
 ),
 supabase
 .from("hr_core_employee_profiles")
 .select("employee_id,private_email,mobile_phone,address_line1,address_line2,postal_code,city,country_code,preferred_language")
 .in("employee_id", employeeIds),
 supabase
 .from("hr_core_employee_employments")
 .select("employee_id,valid_from,valid_to,employment_kind,weekly_hours,pay_type,hourly_rate,monthly_salary,is_limited_term,contract_end_date")
 .in("employee_id", employeeIds)
 .order("valid_from", { ascending: false }),
 ]);
 const depById = new Map<string, string>();
 for (const d of (depRes.data ?? []) as unknown as LookupRow[]) depById.set(d.id, d.name);
 const locById = new Map<string, string>();
 for (const l of (locRes.data ?? []) as unknown as LookupRow[]) locById.set(l.id, l.name);
 const ccById = new Map<string, string>();
 for (const c of (ccRes.data ?? []) as unknown as LookupRow[]) ccById.set(c.id, c.name);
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
 .eq("entity_key", "hr_core_employees")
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
const getHeader = (t: (key: string, vars?: Record<string, string | number>) => string) =>
  cols.map((c) => (c.labelKey ? t(c.labelKey) : (c.label ?? c.key)));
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
 const header = getHeader(t);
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
 if (c.key === "code") return str(e.code);
 if (c.key === "first_name") return str(e.first_name);
 if (c.key === "last_name") return str(e.last_name);
 if (c.key === "email") return str(e.email);
 if (c.key === "work_email") return str(e.work_email);
 if (c.key === "phone") return str(e.phone);
 if (c.key === "department") return e.department_id ? str(depById.get(e.department_id) ?? "") : "";
 if (c.key === "location") return e.location_id ? str(locById.get(e.location_id) ?? "") : "";
 if (c.key === "cost_center") return e.cost_center_id ? str(ccById.get(e.cost_center_id) ?? "") : "";
 if (c.key === "manager_employee_number") return e.manager_employee_id ? str(mgrEmpNoById.get(e.manager_employee_id) ?? "") : "";
 if (c.key === "status") return str(e.status);
 if (c.key === "is_active") return e.is_active ? "true" : "false";
 if (c.key === "job_title") return str(e.job_title);
 // Personal / Payroll
 if (c.key === "birth_date") return str(e.birth_date);
 if (c.key === "nationality") return str(e.nationality);
 // Social Security & Tax
 if (c.key === "social_security_number") return str(e.social_security_number);
 if (c.key === "tax_id") return str(e.tax_id);
 if (c.key === "tax_class") return str(e.tax_class);
 if (c.key === "church_tax") return e.church_tax ? "true" : "false";
 if (c.key === "health_insurance_type") return str(e.health_insurance_type);
 if (c.key === "health_insurance_name") return str(e.health_insurance_name);
 if (c.key === "health_insurance_number") return str(e.health_insurance_number);
 if (c.key === "children_count") return e.children_count !== null && e.children_count !== undefined ? String(e.children_count) : "";
 // Bank
 if (c.key === "bank_iban") return str(e.bank_iban);
 if (c.key === "bank_bic") return str(e.bank_bic);
 if (c.key === "bank_name") return str(e.bank_name);
 if (c.key === "bank_account_holder") return str(e.bank_account_holder);
 // VWL
 if (c.key === "vwl_participation") return e.vwl_participation ? "true" : "false";
 if (c.key === "vwl_employer_amount") return e.vwl_employer_amount !== null && e.vwl_employer_amount !== undefined ? String(e.vwl_employer_amount) : "";
 if (c.key === "vwl_employee_amount") return e.vwl_employee_amount !== null && e.vwl_employee_amount !== undefined ? String(e.vwl_employee_amount) : "";
 if (c.key === "vwl_contract_number") return str(e.vwl_contract_number);
 if (c.key === "vwl_bank_name") return str(e.vwl_bank_name);
 // Pension
 if (c.key === "pension_participation") return e.pension_participation ? "true" : "false";
 if (c.key === "pension_employee_contribution") return e.pension_employee_contribution !== null && e.pension_employee_contribution !== undefined ? String(e.pension_employee_contribution) : "";
 // Company Car
 if (c.key === "company_car") return e.company_car ? "true" : "false";
 if (c.key === "company_car_type") return str(e.company_car_type);
 if (c.key === "company_car_license_plate") return str(e.company_car_license_plate);
 if (c.key === "company_car_taxation_method") return str(e.company_car_taxation_method);
 if (c.key === "company_car_list_price") return e.company_car_list_price !== null && e.company_car_list_price !== undefined ? String(e.company_car_list_price) : "";
 if (c.key === "company_car_distance_km") return e.company_car_distance_km !== null && e.company_car_distance_km !== undefined ? String(e.company_car_distance_km) : "";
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
