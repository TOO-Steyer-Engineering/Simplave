export type EmployeeRow = {
 id: string;
 tenant_id: string;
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
 is_active: boolean;
 status: string;
 user_id: string | null;
 has_login: boolean;
};
export type EmployeeProfileRow = {
 employee_id: string;
 tenant_id: string;
 private_email: string | null;
 mobile_phone: string | null;
 address_line1: string | null;
 address_line2: string | null;
 postal_code: string | null;
 city: string | null;
 country_code: string | null;
 preferred_language: string | null;
};
export type EmployeeEmploymentRow = {
 id: string;
 tenant_id: string;
 employee_id: string;
 valid_from: string; // YYYY-MM-DD
 valid_to: string | null; // YYYY-MM-DD
 employment_kind: string;
 weekly_hours: string | number | null;
 department_id: string | null;
 location_id: string | null;
 job_title: string | null;
 note: string | null;
};
export type EmployeeDocumentRow = {
 id: string;
 tenant_id: string;
 employee_id: string;
 category: string;
 title: string;
 issuer: string | null;
 issued_at: string | null; // YYYY-MM-DD
 expires_at: string | null; // YYYY-MM-DD
 storage_path: string | null;
 is_private: boolean;
 note: string | null;
};
export type LookupRow = { id: string; name: string };
export type ManagerLookupRow = { id: string; label: string };
export type CustomFieldType = "text" | "number" | "bool" | "date" | "json" | "select";
export type CustomFieldRow = {
 id: string;
 tenant_id: string;
 module_key: string;
 entity_key: string;
 field_key: string;
 label: string;
 field_type: string;
 is_required: boolean;
 is_active: boolean;
 options: unknown | null;
 manage_permission_key: string | null;
 view_permission_key: string | null;
};
export type CustomFieldValueRow = {
 id: string;
 tenant_id: string;
 custom_field_id: string;
 record_id: string;
 value_text: string | null;
 value_number: string | number | null;
 value_bool: boolean | null;
 value_date: string | null; // YYYY-MM-DD
 value_json: unknown | null;
};
export type EmployeeDetailPayload = {
 employee: EmployeeRow;
 profile: EmployeeProfileRow | null;
 employments: EmployeeEmploymentRow[];
 documents: EmployeeDocumentRow[];
 departments: LookupRow[];
 locations: LookupRow[];
 managers: ManagerLookupRow[];
 customFields: CustomFieldRow[];
 customFieldValues: CustomFieldValueRow[];
 myRoles: string[];
 canEdit: boolean;
};
