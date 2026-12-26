import type { EmployeeViewInitial } from "@/lib/hr/employee-modal-types";

type NameJoin = { name: string | null } | { name: string | null }[] | null | undefined;

export type EmployeeProfileJoin = {
  private_email: string | null;
  mobile_phone: string | null;
  address_line1: string | null;
  address_line2: string | null;
  postal_code: string | null;
  city: string | null;
  country_code: string | null;
  preferred_language: string | null;
  emergency_contact_name: string | null;
  emergency_contact_relationship: string | null;
  emergency_contact_phone: string | null;
};

export type EmployeeListDbRow = {
  id: string;
  employee_number: string | null;
  code: string | null;
  first_name: string;
  last_name: string;
  email: string | null;
  work_email: string | null;
  phone: string | null;
  job_title: string | null;
  department_id: string | null;
  location_id: string | null;
  manager_employee_id: string | null;
  cost_center_id: string | null;
  is_active: boolean;
  status: string;
  photo_url: string | null;
  birth_date: string | null;
  nationality: string | null;
  tax_id: string | null;
  social_security_number: string | null;
  tax_class: string | null;
  church_tax: boolean;
  bank_iban: string | null;
  bank_name: string | null;
  bank_account_holder: string | null;
  vwl_participation: boolean;
  pension_participation: boolean;
  company_car: boolean;
  departments: NameJoin;
  locations: NameJoin;
  hr_core_employee_profiles: EmployeeProfileJoin | EmployeeProfileJoin[] | null;
};

function firstJoinName(rel: NameJoin): string {
  if (!rel) return "";
  const obj = Array.isArray(rel) ? rel[0] : rel;
  return String(obj?.name ?? "").trim();
}

function firstProfile(
  prof: EmployeeProfileJoin | EmployeeProfileJoin[] | null | undefined,
): EmployeeProfileJoin | null {
  if (!prof) return null;
  return Array.isArray(prof) ? prof[0] ?? null : prof;
}

export function mapEmployeeRowToViewInitial(
  e: EmployeeListDbRow,
  managerLabelById: Map<string, string>,
  costCenterLabelById: Map<string, string>,
): EmployeeViewInitial {
  const prof = firstProfile(e.hr_core_employee_profiles);
  return {
    id: e.id,
    employee_number: e.employee_number,
    code: e.code,
    first_name: e.first_name,
    last_name: e.last_name,
    email: e.email,
    work_email: e.work_email,
    phone: e.phone,
    job_title: e.job_title,
    department_id: e.department_id,
    location_id: e.location_id,
    manager_employee_id: e.manager_employee_id,
    cost_center_id: e.cost_center_id,
    is_active: e.is_active,
    status: e.status,
    photo_url: e.photo_url,
    birth_date: e.birth_date,
    nationality: e.nationality,
    deptName: firstJoinName(e.departments) || "—",
    locName: firstJoinName(e.locations) || "—",
    mgrLabel: e.manager_employee_id ? (managerLabelById.get(e.manager_employee_id) ?? "—") : "—",
    costCenterLabel: e.cost_center_id ? (costCenterLabelById.get(e.cost_center_id) ?? "—") : "—",
    private_email: prof?.private_email ?? null,
    mobile_phone: prof?.mobile_phone ?? null,
    address_line1: prof?.address_line1 ?? null,
    address_line2: prof?.address_line2 ?? null,
    postal_code: prof?.postal_code ?? null,
    city: prof?.city ?? null,
    country_code: prof?.country_code ?? null,
    preferred_language: prof?.preferred_language ?? null,
    emergency_contact_name: prof?.emergency_contact_name ?? null,
    emergency_contact_relationship: prof?.emergency_contact_relationship ?? null,
    emergency_contact_phone: prof?.emergency_contact_phone ?? null,
    tax_id: e.tax_id,
    social_security_number: e.social_security_number,
    tax_class: e.tax_class,
    church_tax: e.church_tax,
    bank_iban: e.bank_iban,
    bank_name: e.bank_name,
    bank_account_holder: e.bank_account_holder,
    vwl_participation: e.vwl_participation,
    pension_participation: e.pension_participation,
    company_car: e.company_car,
  };
}
