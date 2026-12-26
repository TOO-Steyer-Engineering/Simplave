import { redirect } from "next/navigation";
import { getServerTranslator } from "@/i18n/server";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { hasAnyNormalizedRole } from "@/lib/server/main-access";
import { hasPermission } from "@/lib/permissions/permission-checks";
import { listCostCenters } from "@/lib/cost-centers/list-cost-centers";
import {
  mapEmployeeRowToViewInitial,
  type EmployeeListDbRow,
} from "@/lib/hr/employee-list-map";
import {
  TreePageMain,
} from "@/components/layout/tree-page";
import { employeeFormErrorMessageKey } from "@/lib/hr/employee-form-error";
import { HrEmployeesListClient } from "./HrEmployeesListClient";
import { parseEmployeesHubParams } from "./employees-list-url";
import { personalLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { loadEntityDocumentMenuCapabilities } from "@/lib/documents/load-entity-document-menu-capabilities.server";
import { employeeDepartmentLocationNameEmbeds } from "@/lib/hr/employee-select-embeds";
import { loadEmployeeDetailPayload } from "@/lib/hr/load-employee-detail.server";
import { peekCoreSequenceNumber } from "@/lib/sequences/peek";
import { ensureDefaultNumberSequences } from "@/lib/sequences/ensure-defaults.server";

type DepartmentRow = { id: string; name: string | null };
type LocationRow = { id: string; name: string | null };
type ManagerRow = {
  id: string;
  employee_number: string | null;
  first_name: string | null;
  last_name: string | null;
};

const EMPLOYEE_LIST_SELECT =
  `id, employee_number, code, first_name, last_name, email, work_email, phone, job_title, department_id, location_id, manager_employee_id, cost_center_id, is_active, status, photo_url, birth_date, nationality, tax_id, social_security_number, tax_class, church_tax, bank_iban, bank_name, bank_account_holder, vwl_participation, pension_participation, company_car, user_id, has_login, ${employeeDepartmentLocationNameEmbeds}, hr_core_employee_profiles(private_email, mobile_phone, address_line1, address_line2, postal_code, city, country_code, preferred_language, emergency_contact_name, emergency_contact_relationship, emergency_contact_phone)`;

function getBanner(
  sp: Record<string, string | string[] | undefined>,
  t: (k: string) => string,
): { type: "ok" | "error"; msg: string } | null {
  const ok = getString(sp, "ok");
  const err = getString(sp, "error");
  if (ok === "deleted") return { type: "ok", msg: t("dashboard.personnel.hrCore.employees.banner.deleted") };
  if (ok === "created") return { type: "ok", msg: t("dashboard.personnel.hrCore.employees.banner.created") };
  if (ok) return { type: "ok", msg: ok };
  if (err) {
    const mapped = employeeFormErrorMessageKey(err);
    return {
      type: "error",
      msg: mapped
        ? t(`dashboard.personnel.hrCore.employees.${mapped}`)
        : decodeURIComponent(err),
    };
  }
  return null;
}

function getString(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  if (Array.isArray(v)) return (v[0] ?? "").trim();
  if (typeof v === "string") return v.trim();
  return "";
}

function getMulti(sp: Record<string, string | string[] | undefined>, key: string): string[] {
  const v = sp[key];
  const raw = Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
  const parts = raw.flatMap((x) => String(x).split(","));
  const cleaned = parts.map((x) => x.trim()).filter((x) => x.length > 0);
  return Array.from(new Set(cleaned));
}

export default async function EmployeesPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
  embeddedInHub?: boolean;
}) {
  const sp = (await Promise.resolve(searchParams)) ?? {};
  if (!embeddedInHub) {
    redirect(personalLegacySearchToHubHref("employees", sp));
  }
  const deptIds = getMulti(sp, "dept");
  const mgrIds = getMulti(sp, "mgr");
  const jobTitles = getMulti(sp, "job");
  const locIds = getMulti(sp, "loc");
  const status = getString(sp, "status");

  const { supabase, roles: roleNames, tenantId } = await requireRequestAccessContext("/auth");
  const { t, locale } = await getServerTranslator(tenantId ?? undefined);

  const canAccess = hasAnyNormalizedRole(roleNames, ["admin", "gf", "it_admin", "it/admin", "office", "hr"]);
  if (!canAccess) redirect("/dashboard");

  await ensureDefaultNumberSequences(supabase);

  const [deptRes, locRes, mgrRes, jtRes, costCenterRows, suggestedEmployeeNumber] = await Promise.all([
    supabase.from("departments").select("id,name").order("name", { ascending: true }),
    supabase.from("locations").select("id,name").order("name", { ascending: true }),
    supabase
      .from("hr_core_employees")
      .select("id, employee_number, first_name, last_name")
      .order("last_name", { ascending: true })
      .limit(5000),
    supabase.from("hr_core_employees").select("job_title").limit(5000),
    listCostCenters(supabase, { locale, activeOnly: true }),
    peekCoreSequenceNumber(supabase, "employee").catch(() => null),
  ]);

  const departments = (deptRes.data ?? []) as unknown as DepartmentRow[];
  const locations = (locRes.data ?? []) as unknown as LocationRow[];
  const managers = (mgrRes.data ?? []) as unknown as ManagerRow[];

  const managerLabelById = new Map<string, string>();
  const managerOptions: { id: string; label: string }[] = [];
  for (const m of managers) {
    const first = (m.first_name ?? "").trim();
    const last = (m.last_name ?? "").trim();
    const num = (m.employee_number ?? "").trim();
    const name = [last, first].filter(Boolean).join(", ").trim();
    const label = name ? (num ? `${name} (${num})` : name) : num || "—";
    managerLabelById.set(m.id, label);
    managerOptions.push({ id: m.id, label });
  }

  const jobTitleSet = new Set<string>();
  for (const r of (jtRes.data ?? []) as unknown as { job_title?: string | null }[]) {
    const jt = (r.job_title ?? "").trim();
    if (jt) jobTitleSet.add(jt);
  }
  const jobTitleOptions = Array.from(jobTitleSet).sort((a, b) => a.localeCompare(b));

  const costCenterLabelById = new Map<string, string>();
  const costCentersForForm = costCenterRows.map((c) => {
    const label = c.code ? `${c.code} - ${c.name}` : c.name;
    costCenterLabelById.set(c.id, label);
    return { id: c.id, code: c.code, name: c.name };
  });

  const showLocationFilter = locations.length > 1;

  let query = supabase
    .from("hr_core_employees")
    .select(EMPLOYEE_LIST_SELECT)
    .order("last_name", { ascending: true })
    .order("first_name", { ascending: true });

  if (deptIds.length > 0) query = query.in("department_id", deptIds);
  if (mgrIds.length > 0) query = query.in("manager_employee_id", mgrIds);
  if (jobTitles.length > 0) query = query.in("job_title", jobTitles);
  if (showLocationFilter && locIds.length > 0) query = query.in("location_id", locIds);
  if (status === "active") query = query.eq("is_active", true);
  else if (status === "inactive") query = query.eq("is_active", false);

  const empRes = await query;
  const rows = (empRes.data ?? []) as unknown as EmployeeListDbRow[];

  const canBulk = roleNames.includes("admin") || roleNames.includes("hr");
  const canWrite = canBulk;
  const canExport = roleNames.includes("admin") || roleNames.includes("hr") || roleNames.includes("office");
  const canImport = roleNames.includes("admin") || roleNames.includes("hr");
  const canManageAccounts = await hasPermission(supabase, "roles.manage");

  const employeesForList = rows.map((e) => {
    const view = mapEmployeeRowToViewInitial(e, managerLabelById, costCenterLabelById);
    return {
      id: view.id,
      employee_number: view.employee_number,
      first_name: view.first_name,
      last_name: view.last_name,
      email: view.email,
      work_email: view.work_email,
      is_active: view.is_active,
      photo_url: view.photo_url,
      job_title: view.job_title,
      deptName: view.deptName,
      locName: view.locName,
      mgrLabel: view.mgrLabel,
      user_id: (e as { user_id?: string | null }).user_id ?? null,
      has_login: Boolean((e as { has_login?: boolean | null }).has_login),
    };
  });

  const deptsForBulk = departments.map((d) => ({
    id: d.id,
    name: (d.name ?? "—").trim() || "—",
  }));
  const locsForBulk = locations.map((l) => ({
    id: l.id,
    name: (l.name ?? "—").trim() || "—",
  }));

  const banner = getBanner(sp, t);
  const documentMenuCapabilities = await loadEntityDocumentMenuCapabilities(supabase);

  const hubParams = parseEmployeesHubParams(
    Object.fromEntries(
      Object.entries(sp).map(([key, value]) => [
        key,
        Array.isArray(value) ? (value[0] ?? "") : (value ?? ""),
      ]),
    ),
  );

  const employeeIds = new Set(employeesForList.map((employee) => employee.id));
  const requestedEmployeeId =
    hubParams.employee && employeeIds.has(hubParams.employee) ? hubParams.employee : "";
  const fallbackEmployeeId = employeesForList[0]?.id ?? "";
  const selectedEmployeeId = requestedEmployeeId || fallbackEmployeeId;

  const canEditEmployee =
    roleNames.includes("admin") || roleNames.includes("hr") || roleNames.includes("office");

  const selectedEmployeeDetail = selectedEmployeeId
    ? await loadEmployeeDetailPayload(supabase, selectedEmployeeId, {
        myRoles: roleNames,
        canEdit: canEditEmployee,
      })
    : null;

  return (
    <TreePageMain className="flex min-h-0 min-w-0 flex-1 flex-col">
      {banner ? (
        <div
          className={[
            "mb-4 shrink-0 rounded-[5px] border px-4 py-3 text-sm",
            banner.type === "ok"
              ? "ui-status ui-status--ok"
              : "ui-status ui-status--bad",
          ].join(" ")}
        >
          {banner.msg}
        </div>
      ) : null}

      <HrEmployeesListClient
        employees={employeesForList}
        costCenters={costCentersForForm}
        departments={deptsForBulk}
        locations={locsForBulk}
        managers={managerOptions}
        jobTitleOptions={jobTitleOptions}
        deptFilter={deptIds[0] ?? ""}
        mgrFilter={mgrIds[0] ?? ""}
        jobFilter={jobTitles[0] ?? ""}
        locFilter={locIds[0] ?? ""}
        statusFilter={status}
        showLocationFilter={showLocationFilter}
        canWrite={canWrite}
        canExport={canExport}
        canImport={canImport}
        canManageAccounts={canManageAccounts}
        documentMenuCapabilities={documentMenuCapabilities}
        suggestedEmployeeNumber={suggestedEmployeeNumber}
        hubParams={hubParams}
        selectedEmployeeId={selectedEmployeeId}
        selectedEmployeeDetail={selectedEmployeeDetail}
      />
    </TreePageMain>
  );
}
