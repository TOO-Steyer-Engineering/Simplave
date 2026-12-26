/** View-/Form-Daten für Mitarbeiter-Modals (Listen-Pattern). */
export type EmployeeViewInitial = {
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
  deptName: string;
  locName: string;
  mgrLabel: string;
  costCenterLabel: string;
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
};

export type EmployeeFormInitial = EmployeeViewInitial;

export function employeeDisplayName(e: Pick<EmployeeViewInitial, "first_name" | "last_name">): string {
  const first = (e.first_name ?? "").trim();
  const last = (e.last_name ?? "").trim();
  return [last, first].filter(Boolean).join(", ").trim() || "—";
}
