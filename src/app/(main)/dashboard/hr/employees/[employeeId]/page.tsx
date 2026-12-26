import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireHrRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { CardContentSkeleton } from "@/components/ui/loading-skeletons";
import EmployeeDetailClient from "./EmployeeDetailClient";
import type { EmployeeDetailPayload, EmployeeDocumentRow, EmployeeEmploymentRow, EmployeeProfileRow, EmployeeRow, LookupRow, ManagerLookupRow, CustomFieldRow, CustomFieldValueRow } from "./types";
type RoleJoinRow = { roles: { name: string }[] | null };
export default async function EmployeeDetailPage({ params }: { params: { employeeId: string } }) {
 const employeeId = params.employeeId;
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) redirect("/auth/login");
 await requireHrRead(supabase, "/dashboard?error=forbidden");
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", auth.user.id);
 const myRoles = ((roleRes ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canEdit = true;
 const employeeQ = supabase.from("employees").select("*").eq("id", employeeId).single();
 const profileQ = supabase.from("employee_profiles").select("*").eq("employee_id", employeeId).maybeSingle();
 const employmentsQ = supabase
 .from("employee_employments")
 .select("*")
 .eq("employee_id", employeeId)
 .order("valid_from", { ascending: false });
 const documentsQ = supabase
 .from("employee_documents")
 .select("*")
 .eq("employee_id", employeeId)
 .order("created_at", { ascending: false });
 const departmentsQ = supabase.from("departments").select("id,name").order("name", { ascending: true });
 const locationsQ = supabase.from("locations").select("id,name").order("name", { ascending: true });
 const customFieldsQ = supabase
 .from("custom_fields")
 .select("id, tenant_id, module_key, entity_key, field_key, label, field_type, is_required, is_active, options, manage_permission_key, view_permission_key")
 .eq("entity_key", "employees")
 .eq("is_active", true)
 .order("label", { ascending: true });
 const customValuesQ = supabase
 .from("custom_field_values")
 .select("id, tenant_id, custom_field_id, record_id, value_text, value_number, value_bool, value_date, value_json")
 .eq("record_id", employeeId);
 const managersQ = supabase
 .from("employees")
 .select("id,first_name,last_name,employee_number,code")
 .eq("is_active", true)
 .order("last_name", { ascending: true })
 .limit(2000);
 const [employeeRes, profileRes, empRes, docRes, depRes, locRes, mgrRes, cfRes, cfvRes] = await Promise.all([
 employeeQ,
 profileQ,
 employmentsQ,
 documentsQ,
 departmentsQ,
 locationsQ,
 managersQ,
 customFieldsQ,
 customValuesQ,
 ]);
 if (employeeRes.error || !employeeRes.data) redirect("/dashboard/hr/employees?error=employee_not_found");
 const employee = employeeRes.data as unknown as EmployeeRow;
 const profile = (profileRes.data ?? null) as unknown as EmployeeProfileRow | null;
 const employments = (empRes.data ?? []) as unknown as EmployeeEmploymentRow[];
 const documents = (docRes.data ?? []) as unknown as EmployeeDocumentRow[];
 const departments = ((depRes.data ?? []) as unknown as LookupRow[]).map((d) => ({ id: d.id, name: d.name }));
 const locations = ((locRes.data ?? []) as unknown as LookupRow[]).map((l) => ({ id: l.id, name: l.name }));
 function resolveCustomFieldType(t: string): "text"|"number"|"bool"|"date"|"json"|"select"|"multiselect" {
 const x = (t || "").toLowerCase();
 if (x === "number") return "number";
 if (x === "bool" || x === "boolean") return "bool";
 if (x === "date") return "date";
 if (x === "json" || x === "jsonb") return "json";
 if (x === "select") return "select";
 if (x === "multiselect") return "multiselect";
 return "text";
 }
 function resolveChoices(opts: unknown): Array<{ value: string; label: string }> {
 if (!opts) return [];
 // allowed shapes: ["A","B"], [{value,label}], {choices:[...]}
 const anyOpts: any = opts as any;
 const raw = Array.isArray(anyOpts) ? anyOpts : Array.isArray(anyOpts?.choices) ? anyOpts.choices : [];
 const out: Array<{ value: string; label: string }> = [];
 for (const it of raw) {
 if (typeof it === "string") out.push({ value: it, label: it });
 else if (it && typeof it === "object" && typeof it.value === "string") out.push({ value: it.value, label: typeof it.label === "string" ? it.label : it.value });
 }
 return out;
 }
 const customFieldValues = ((cfvRes?.data ?? []) as unknown as CustomFieldValueRow[]);
 const managers: ManagerLookupRow[] = ((mgrRes.data ?? []) as unknown as Array<{
 id: string;
 first_name: string;
 last_name: string;
 employee_number: string | null;
 code: string | null;
 }>).map((m) => ({
 id: m.id,
 label: `${m.last_name} ${m.first_name}${m.employee_number ? ` (#${m.employee_number})` : m.code ? ` (${m.code})` : ""}`,
 }));
 const customFields = ((cfRes?.data ?? []) as unknown as CustomFieldRow[]);
 const payload: EmployeeDetailPayload = {
 customFields,
 customFieldValues,
 employee,
 profile,
 employments,
 documents,
 departments,
 locations,
 managers,
 myRoles,
 canEdit,
 };
 const { t } = await getServerTranslator();
 return (
 <Suspense fallback={<CardContentSkeleton className="m-4" />}>
 <EmployeeDetailClient data={payload} />
 </Suspense>
 );
}
