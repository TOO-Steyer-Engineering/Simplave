import type { SupabaseClient } from "@supabase/supabase-js";

export type EmployeeRegistryColumnKind = "core" | "profile" | "employment" | "custom";

export type EmployeeRegistryColumn = {
  key: string; // CSV header key (stable)
  /** i18n key for base columns (hr.employeeFields.<key>) */
  labelKey?: string;
  /** human label for custom fields (from DB) */
  label?: string;
  kind: EmployeeRegistryColumnKind;
  customFieldId?: string;
  customFieldKey?: string;
  customFieldType?: string;
};

type CustomFieldDbRow = {
  id: string;
  field_key: string;
  label: string;
  field_type: string;
};

function isCustomFieldDbRow(v: unknown): v is CustomFieldDbRow {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    typeof r.field_key === "string" &&
    typeof r.label === "string" &&
    typeof r.field_type === "string"
  );
}

export async function buildEmployeeRegistry(supabase: SupabaseClient): Promise<EmployeeRegistryColumn[]> {
  const base: EmployeeRegistryColumn[] = [
    // ── Core Identity ──
    { key: "employee_number", labelKey: "hr.employeeFields.employee_number", kind: "core" },
    { key: "code", labelKey: "hr.employeeFields.code", kind: "core" },
    { key: "first_name", labelKey: "hr.employeeFields.first_name", kind: "core" },
    { key: "last_name", labelKey: "hr.employeeFields.last_name", kind: "core" },
    { key: "email", labelKey: "hr.employeeFields.email", kind: "core" },
    { key: "work_email", labelKey: "hr.employeeFields.work_email", kind: "core" },
    { key: "phone", labelKey: "hr.employeeFields.phone", kind: "core" },
    { key: "department", labelKey: "hr.employeeFields.department", kind: "core" },
    { key: "location", labelKey: "hr.employeeFields.location", kind: "core" },
    { key: "cost_center", labelKey: "hr.employeeFields.cost_center", kind: "core" },
    { key: "manager_employee_number", labelKey: "hr.employeeFields.manager_employee_number", kind: "core" },
    { key: "status", labelKey: "hr.employeeFields.status", kind: "core" },
    { key: "is_active", labelKey: "hr.employeeFields.is_active", kind: "core" },
    { key: "job_title", labelKey: "hr.employeeFields.job_title", kind: "core" },

    // ── Personal / Payroll-relevant ──
    { key: "birth_date", labelKey: "hr.employeeFields.birth_date", kind: "core" },
    { key: "nationality", labelKey: "hr.employeeFields.nationality", kind: "core" },

    // ── Social Security & Tax ──
    { key: "social_security_number", labelKey: "hr.employeeFields.social_security_number", kind: "core" },
    { key: "tax_id", labelKey: "hr.employeeFields.tax_id", kind: "core" },
    { key: "tax_class", labelKey: "hr.employeeFields.tax_class", kind: "core" },
    { key: "church_tax", labelKey: "hr.employeeFields.church_tax", kind: "core" },
    { key: "health_insurance_type", labelKey: "hr.employeeFields.health_insurance_type", kind: "core" },
    { key: "health_insurance_name", labelKey: "hr.employeeFields.health_insurance_name", kind: "core" },
    { key: "health_insurance_number", labelKey: "hr.employeeFields.health_insurance_number", kind: "core" },
    { key: "children_count", labelKey: "hr.employeeFields.children_count", kind: "core" },

    // ── Bank Account ──
    { key: "bank_iban", labelKey: "hr.employeeFields.bank_iban", kind: "core" },
    { key: "bank_bic", labelKey: "hr.employeeFields.bank_bic", kind: "core" },
    { key: "bank_name", labelKey: "hr.employeeFields.bank_name", kind: "core" },
    { key: "bank_account_holder", labelKey: "hr.employeeFields.bank_account_holder", kind: "core" },

    // ── VWL (Vermögenswirksame Leistungen) ──
    { key: "vwl_participation", labelKey: "hr.employeeFields.vwl_participation", kind: "core" },
    { key: "vwl_employer_amount", labelKey: "hr.employeeFields.vwl_employer_amount", kind: "core" },
    { key: "vwl_employee_amount", labelKey: "hr.employeeFields.vwl_employee_amount", kind: "core" },
    { key: "vwl_contract_number", labelKey: "hr.employeeFields.vwl_contract_number", kind: "core" },
    { key: "vwl_bank_name", labelKey: "hr.employeeFields.vwl_bank_name", kind: "core" },

    // ── Pension (bAV) ──
    { key: "pension_participation", labelKey: "hr.employeeFields.pension_participation", kind: "core" },
    { key: "pension_employee_contribution", labelKey: "hr.employeeFields.pension_employee_contribution", kind: "core" },

    // ── Company Car ──
    { key: "company_car", labelKey: "hr.employeeFields.company_car", kind: "core" },
    { key: "company_car_type", labelKey: "hr.employeeFields.company_car_type", kind: "core" },
    { key: "company_car_license_plate", labelKey: "hr.employeeFields.company_car_license_plate", kind: "core" },
    { key: "company_car_taxation_method", labelKey: "hr.employeeFields.company_car_taxation_method", kind: "core" },
    { key: "company_car_list_price", labelKey: "hr.employeeFields.company_car_list_price", kind: "core" },
    { key: "company_car_distance_km", labelKey: "hr.employeeFields.company_car_distance_km", kind: "core" },

    // ── Profile / Contact ──
    { key: "private_email", labelKey: "hr.employeeFields.private_email", kind: "profile" },
    { key: "mobile_phone", labelKey: "hr.employeeFields.mobile_phone", kind: "profile" },
    { key: "address_line1", labelKey: "hr.employeeFields.address_line1", kind: "profile" },
    { key: "address_line2", labelKey: "hr.employeeFields.address_line2", kind: "profile" },
    { key: "postal_code", labelKey: "hr.employeeFields.postal_code", kind: "profile" },
    { key: "city", labelKey: "hr.employeeFields.city", kind: "profile" },
    { key: "country_code", labelKey: "hr.employeeFields.country_code", kind: "profile" },
    { key: "preferred_language", labelKey: "hr.employeeFields.preferred_language", kind: "profile" },

    // ── Employment (latest) ──
    { key: "employment_kind", labelKey: "hr.employeeFields.employment_kind", kind: "employment" },
    { key: "weekly_hours", labelKey: "hr.employeeFields.weekly_hours", kind: "employment" },
    { key: "valid_from", labelKey: "hr.employeeFields.valid_from", kind: "employment" },
    { key: "valid_to", labelKey: "hr.employeeFields.valid_to", kind: "employment" },
    { key: "pay_type", labelKey: "hr.employeeFields.pay_type", kind: "employment" },
    { key: "hourly_rate", labelKey: "hr.employeeFields.hourly_rate", kind: "employment" },
    { key: "monthly_salary", labelKey: "hr.employeeFields.monthly_salary", kind: "employment" },
    { key: "is_limited_term", labelKey: "hr.employeeFields.is_limited_term", kind: "employment" },
    { key: "contract_end_date", labelKey: "hr.employeeFields.contract_end_date", kind: "employment" },
  ];

  const { data: cf, error: cfErr } = await supabase
    .from("custom_fields")
    .select("id, field_key, label, field_type")
    .eq("entity_key", "hr_core_employees")
    .eq("is_active", true)
    .order("label", { ascending: true });

  if (cfErr) throw cfErr;

  const custom: EmployeeRegistryColumn[] = [];
  for (const row of (cf ?? []) as unknown[]) {
    if (!isCustomFieldDbRow(row)) continue;

    const fieldKey = row.field_key.trim();
    if (!fieldKey) continue;

    custom.push({
      key: "cf__" + fieldKey,
      label: row.label,
      kind: "custom",
      customFieldId: row.id,
      customFieldKey: fieldKey,
      customFieldType: row.field_type,
    });
  }

  return [...base, ...custom];
}

export function csvEscape(value: string, delimiter: string): string {
  const v = value ?? "";
  const needsQuotes = v.includes(delimiter) || v.includes("\"") || v.includes("\n") || v.includes("\r");
  if (!needsQuotes) return v;
  return "\"" + v.replace(/\"/g, "\"\"") + "\"";
}

export function toCsv(rows: string[][], delimiter = ","): string {
  return rows
    .map((r) => r.map((c) => csvEscape(String(c ?? ""), delimiter)).join(delimiter))
    .join("\n");
}
