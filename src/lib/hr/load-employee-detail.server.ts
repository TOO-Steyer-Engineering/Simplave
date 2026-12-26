import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getServerTranslator } from "@/i18n/server";
import { listCostCenters } from "@/lib/cost-centers/list-cost-centers";
import { employeeDocumentStoragePath } from "@/lib/hr/employee-document-storage";
import {
  ensureEmployeeCompanyFolder,
  loadEmployeeFilesOpenHref,
} from "@/lib/hr/employee-files-folder.server";
import type {
  ApprenticeDataRow,
  ChangeLogRow,
  ContractTypeRow,
  CustomFieldRow,
  CustomFieldValueRow,
  EmployeeAssignmentRow,
  EmployeeDetailPayload,
  EmployeeDocumentRow,
  EmployeeEmploymentRow,
  EmployeeProfileRow,
  EmployeeRow,
  InternshipDataRow,
  LegalEntityLookup,
  LimitWarning,
  LookupRow,
  ManagerLookupRow,
  MinijobTrackingRow,
  PayGradeAssignmentRow,
  PayGradeDefinitionLookup,
  EffectivePayGradeValues,
  ProjectLookupRow,
  TempWorkerDataRow,
  WorkStudentDataRow,
} from "@/app/(main)/dashboard/hr/hr-core-employees/[employeeId]/types";

export type LoadEmployeeDetailOptions = {
  myRoles: string[];
  canEdit: boolean;
};

export async function loadEmployeeDetailPayload(
  supabase: SupabaseClient,
  employeeId: string,
  options: LoadEmployeeDetailOptions,
): Promise<EmployeeDetailPayload | null> {
  const employeeQ = supabase.from("hr_core_employees").select("*").eq("id", employeeId).single();
  const profileQ = supabase.from("hr_core_employee_profiles").select("*").eq("employee_id", employeeId).maybeSingle();
  const employmentsQ = supabase
    .from("hr_core_employee_employments")
    .select("*")
    .eq("employee_id", employeeId)
    .order("valid_from", { ascending: false });
  const documentsQ = supabase
    .from("hr_core_employee_documents")
    .select("*")
    .eq("employee_id", employeeId)
    .order("created_at", { ascending: false });
  const departmentsQ = supabase.from("departments").select("id,name").order("name", { ascending: true });
  const locationsQ = supabase.from("locations").select("id,name").order("name", { ascending: true });
  const customFieldsQ = supabase
    .from("custom_fields")
    .select("id, tenant_id, module_key, entity_key, field_key, label, field_type, is_required, is_active, options, manage_permission_key, view_permission_key")
    .eq("entity_key", "hr_core_employees")
    .eq("is_active", true)
    .order("label", { ascending: true });
  const customValuesQ = supabase
    .from("custom_field_values")
    .select("id, tenant_id, custom_field_id, record_id, value_text, value_number, value_bool, value_date, value_json")
    .eq("record_id", employeeId);
  const managersQ = supabase
    .from("hr_core_employees")
    .select("id,first_name,last_name,employee_number,code")
    .eq("is_active", true)
    .order("last_name", { ascending: true })
    .limit(2000);
  const changeLogQ = supabase
    .from("hr_core_employee_change_log")
    .select("id, field_name, old_value, new_value, changed_by, changed_at")
    .eq("entity_id", employeeId)
    .order("changed_at", { ascending: false })
    .limit(100);
  const payAssignmentsQ = supabase
    .from("hr_plus_employee_pay_assignments")
    .select("id, pay_grade_definition_id, experience_level, valid_from, valid_to, notes, hr_plus_pay_grade_definitions(code, name, hr_plus_collective_agreements(code, name))")
    .eq("employee_id", employeeId)
    .order("valid_from", { ascending: false });
  const payGradeDefsQ = supabase
    .from("hr_plus_pay_grade_definitions")
    .select("id, code, name, hr_plus_collective_agreements(code, name)")
    .eq("is_active", true)
    .order("level");
  const contractTypesQ = supabase
    .from("hr_core_contract_types")
    .select("*")
    .eq("is_active", true)
    .order("name");
  const apprenticeDataQ = supabase
    .from("hr_plus_apprentice_data")
    .select("*")
    .eq("employee_id", employeeId)
    .maybeSingle();
  const internshipDataQ = supabase
    .from("hr_plus_internship_data")
    .select("*")
    .eq("employee_id", employeeId)
    .maybeSingle();
  const workStudentDataQ = supabase
    .from("hr_plus_work_student_data")
    .select("*")
    .eq("employee_id", employeeId)
    .maybeSingle();
  const tempWorkerDataQ = supabase
    .from("hr_plus_temp_worker_data")
    .select("*")
    .eq("employee_id", employeeId)
    .maybeSingle();
  const assignmentsQ = supabase
    .from("hr_plus_employee_assignments")
    .select("*")
    .eq("employee_id", employeeId)
    .order("valid_from", { ascending: false });
  const legalEntitiesQ = supabase
    .from("hr_core_legal_entities")
    .select("id, name, country")
    .eq("is_active", true)
    .order("name");
  const projectsQ = supabase
    .from("projects")
    .select("id, code, name")
    .eq("is_active", true)
    .order("name", { ascending: true });
  const memberProjectsQ = supabase
    .from("project_members")
    .select("project_id")
    .eq("employee_id", employeeId);
  const currentMonth = new Date().toISOString().slice(0, 7);
  const minijobTrackingQ = supabase
    .from("hr_core_minijob_tracking")
    .select("*")
    .eq("employee_id", employeeId)
    .eq("year_month", currentMonth)
    .maybeSingle();

  const [
    employeeRes,
    profileRes,
    empRes,
    docRes,
    depRes,
    locRes,
    mgrRes,
    cfRes,
    cfvRes,
    changeLogRes,
    payAssignRes,
    payGradeDefsRes,
    contractTypesRes,
    apprenticeRes,
    internshipRes,
    workStudentRes,
    tempWorkerRes,
    assignmentsRes,
    minijobRes,
    legalEntitiesRes,
    projectsRes,
    memberProjectsRes,
  ] = await Promise.all([
    employeeQ,
    profileQ,
    employmentsQ,
    documentsQ,
    departmentsQ,
    locationsQ,
    managersQ,
    customFieldsQ,
    customValuesQ,
    changeLogQ,
    payAssignmentsQ,
    payGradeDefsQ,
    contractTypesQ,
    apprenticeDataQ,
    internshipDataQ,
    workStudentDataQ,
    tempWorkerDataQ,
    assignmentsQ,
    minijobTrackingQ,
    legalEntitiesQ,
    projectsQ,
    memberProjectsQ,
  ]);

  if (employeeRes.error || !employeeRes.data) return null;

  const employee = employeeRes.data as unknown as EmployeeRow;
  const profile = (profileRes.data ?? null) as unknown as EmployeeProfileRow | null;
  const employments = (empRes.data ?? []) as unknown as EmployeeEmploymentRow[];
  const documents = (docRes.data ?? []) as unknown as EmployeeDocumentRow[];
  const departments = ((depRes.data ?? []) as unknown as LookupRow[]).map((d) => ({ id: d.id, name: d.name }));
  const locations = ((locRes.data ?? []) as unknown as LookupRow[]).map((l) => ({ id: l.id, name: l.name }));
  const { locale } = await getServerTranslator();
  const costCenterRows = await listCostCenters(supabase, { locale, activeOnly: true });
  const costCenters = costCenterRows.map((c) => ({ id: c.id, code: c.code, name: c.name }));
  const customFieldValues = (cfvRes?.data ?? []) as unknown as CustomFieldValueRow[];
  const managersRaw = (mgrRes.data ?? []) as unknown as Array<{
    id: string;
    first_name: string;
    last_name: string;
    employee_number: string | null;
    code: string | null;
  }>;
  const managers: ManagerLookupRow[] = managersRaw.map((m) => ({
    id: m.id,
    label: `${m.last_name} ${m.first_name}${m.employee_number ? ` (#${m.employee_number})` : m.code ? ` (${m.code})` : ""}`,
  }));

  let managerWarning: string | undefined;
  if (employee.manager_employee_id) {
    const managerExists = managersRaw.some((m) => m.id === employee.manager_employee_id);
    if (!managerExists) {
      const { data: mgrCheck } = await supabase
        .from("hr_core_employees")
        .select("id,first_name,last_name,is_active")
        .eq("id", employee.manager_employee_id)
        .maybeSingle();
      if (!mgrCheck) {
        managerWarning = `Der zugewiesene Vorgesetzte (ID: ${employee.manager_employee_id}) existiert nicht mehr.`;
      } else if (!mgrCheck.is_active) {
        managerWarning = `Der zugewiesene Vorgesetzte "${mgrCheck.last_name} ${mgrCheck.first_name}" ist nicht mehr aktiv.`;
      }
    }
  }

  const customFields = (cfRes?.data ?? []) as unknown as CustomFieldRow[];
  const changeLogRaw = (changeLogRes?.data ?? []) as unknown as Array<{
    id: string;
    field_name: string;
    old_value: string | null;
    new_value: string | null;
    changed_by: string | null;
    changed_at: string;
  }>;
  const userIds = [...new Set(changeLogRaw.map((c) => c.changed_by).filter(Boolean))] as string[];
  const userNameMap = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: empUsers } = await supabase
      .from("hr_core_employees")
      .select("user_id, first_name, last_name")
      .in("user_id", userIds);
    for (const eu of (empUsers ?? []) as { user_id: string; first_name: string; last_name: string }[]) {
      if (eu.user_id) {
        userNameMap.set(eu.user_id, `${eu.first_name} ${eu.last_name}`.trim());
      }
    }
  }
  const changeLog: ChangeLogRow[] = changeLogRaw.map((c) => ({
    id: c.id,
    field_name: c.field_name,
    old_value: c.old_value,
    new_value: c.new_value,
    changed_by: c.changed_by,
    changed_by_name: c.changed_by ? userNameMap.get(c.changed_by) ?? undefined : undefined,
    changed_at: c.changed_at,
  }));
  const payAssignments = (payAssignRes?.data ?? []) as unknown as PayGradeAssignmentRow[];
  const payGradeDefsRaw = (payGradeDefsRes?.data ?? []) as unknown as Array<{
    id: string;
    code: string;
    name: string;
    collective_agreements: { code: string; name: string } | null;
  }>;
  const payGradeDefinitions: PayGradeDefinitionLookup[] = payGradeDefsRaw.map((d) => ({
    id: d.id,
    code: d.code,
    name: d.name,
    agreement_code: d.collective_agreements?.code ?? "",
    agreement_name: d.collective_agreements?.name ?? "",
  }));

  let effectivePayValues: EffectivePayGradeValues | null = null;
  try {
    const { data: effectiveRes } = await supabase.rpc("get_effective_pay_grade_values", {
      p_employee_id: employeeId,
      p_reference_date: new Date().toISOString().slice(0, 10),
    });
    if (effectiveRes && effectiveRes.length > 0) {
      effectivePayValues = effectiveRes[0] as EffectivePayGradeValues;
    }
  } catch {
    // optional RPC
  }

  let limitWarnings: LimitWarning[] = [];
  try {
    const { data: warningsRes } = await supabase.rpc("check_employment_limits", {
      p_employee_id: employeeId,
    });
    limitWarnings = (warningsRes ?? []) as LimitWarning[];
  } catch {
    // optional RPC
  }

  const contractTypes = (contractTypesRes?.data ?? []) as unknown as ContractTypeRow[];
  const apprenticeData = (apprenticeRes?.data ?? null) as unknown as ApprenticeDataRow | null;
  const internshipData = (internshipRes?.data ?? null) as unknown as InternshipDataRow | null;
  const workStudentData = (workStudentRes?.data ?? null) as unknown as WorkStudentDataRow | null;
  const tempWorkerData = (tempWorkerRes?.data ?? null) as unknown as TempWorkerDataRow | null;
  const assignments = (assignmentsRes?.data ?? []) as unknown as EmployeeAssignmentRow[];
  const minijobTracking = (minijobRes?.data ?? null) as unknown as MinijobTrackingRow | null;
  const legalEntitiesData = (legalEntitiesRes?.data ?? []) as unknown as LegalEntityLookup[];
  const projects = ((projectsRes?.data ?? []) as unknown as ProjectLookupRow[]).map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
  }));
  const memberProjectIds = Array.from(
    new Set(
      ((memberProjectsRes?.data ?? []) as Array<{ project_id: string }>).map((row) => row.project_id).filter(Boolean),
    ),
  );
  const projectById = new Map(projects.map((p) => [p.id, p]));
  let memberProjects = memberProjectIds
    .map((id) => projectById.get(id))
    .filter((p): p is ProjectLookupRow => Boolean(p));
  const missingMemberProjectIds = memberProjectIds.filter((id) => !projectById.has(id));
  if (missingMemberProjectIds.length > 0) {
    const { data: extraProjectsRes } = await supabase
      .from("projects")
      .select("id, code, name")
      .in("id", missingMemberProjectIds);
    const extraProjects = (extraProjectsRes ?? []) as ProjectLookupRow[];
    memberProjects = [...memberProjects, ...extraProjects];
  }
  memberProjects.sort((a, b) => a.name.localeCompare(b.name, "de"));

  await ensureEmployeeCompanyFolder(employee);
  const employeeFilesHref = await loadEmployeeFilesOpenHref(employee);

  return {
    customFields,
    customFieldValues,
    employee,
    profile,
    employments,
    documents,
    departments,
    locations,
    costCenters,
    projects,
    memberProjects,
    managers,
    changeLog,
    payAssignments,
    payGradeDefinitions,
    effectivePayValues,
    myRoles: options.myRoles,
    canEdit: options.canEdit,
    managerWarning,
    contractTypes,
    apprenticeData,
    internshipData,
    workStudentData,
    tempWorkerData,
    assignments,
    minijobTracking,
    limitWarnings,
    hasHrPlus: true,
    legalEntities: legalEntitiesData,
    employeeStorageFolder: employeeDocumentStoragePath(employee),
    employeeFilesHref,
  };
}
