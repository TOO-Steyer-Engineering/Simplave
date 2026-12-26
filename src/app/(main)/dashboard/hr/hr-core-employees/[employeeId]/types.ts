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
 cost_center_id: string | null;
 manager_employee_id: string | null;
 is_active: boolean;
 status: string;
 user_id: string | null;
 has_login: boolean;
 // Photo
 photo_url: string | null;
 // Payroll-relevant
 birth_date: string | null;
 nationality: string | null;
 // Pension (bAV)
 pension_participation: boolean;
 pension_employee_contribution: number | null;
 // VWL
 vwl_participation: boolean;
 vwl_employer_amount: number | null;
 vwl_employee_amount: number | null;
 vwl_contract_number: string | null;
 vwl_bank_name: string | null;
 // Company Car
 company_car: boolean;
 company_car_type: string | null;
 company_car_license_plate: string | null;
 company_car_taxation_method: string | null;
 company_car_list_price: number | null;
 company_car_distance_km: number | null;
 // Social Security
 social_security_number: string | null;
 tax_id: string | null;
 tax_class: string | null;
 church_tax: boolean;
 health_insurance_type: string | null;
 health_insurance_name: string | null;
 health_insurance_number: string | null;
 children_count: number | null;
 // Bank Account
 bank_iban: string | null;
 bank_bic: string | null;
 bank_name: string | null;
 bank_account_holder: string | null;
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
 emergency_contact_name: string | null;
 emergency_contact_relationship: string | null;
 emergency_contact_phone: string | null;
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
 // Extended Contract Type fields
 contract_type_id: string | null;
 pay_type: string | null; // SALARY, HOURLY, TRAINING, UNPAID
 hourly_rate: number | null;
 monthly_salary: number | null;
 is_limited_term: boolean;
 contract_end_date: string | null;
 contract_end_reason: string | null;
 // Legal Entity
 legal_entity_id: string | null;
};
// Legal Entity
export type LegalEntityLookup = {
 id: string;
 name: string;
 country: string;
};
// Contract Type Definition (Template)
export type ContractTypeRow = {
 id: string;
 tenant_id: string;
 code: string; // FULL_TIME, PART_TIME, MINIJOB, WORK_STUDENT, APPRENTICE, INTERNSHIP, TEMP_WORKER
 name: string;
 description: string | null;
 category: string; // STANDARD, STUDENT, TRAINEE, EXTERNAL
 default_weekly_hours: number | null;
 max_weekly_hours: number | null;
 min_weekly_hours: number | null;
 default_work_days: number;
 pay_type: string; // SALARY, HOURLY, TRAINING, UNPAID
 monthly_limit: number | null; // Minijob limit
 vacation_entitlement_days: number | null;
 vacation_calculation: string; // FULL, PRORATA_HOURS, PRORATA_DAYS, NONE
 overtime_allowed: boolean;
 flextime_allowed: boolean;
 night_work_allowed: boolean;
 weekend_work_allowed: boolean;
 required_documents: string[];
 validation_rules: Record<string, unknown>;
 requires_student_status: boolean;
 requires_training_plan: boolean;
 requires_supervisor: boolean;
 is_limited_term: boolean;
 is_system: boolean;
 is_active: boolean;
};
// Apprentice / Azubi Data (HR+)
export type ApprenticeDataRow = {
 id: string;
 tenant_id: string;
 employee_id: string;
 employment_id: string | null;
 occupation_code: string | null;
 occupation_name: string;
 training_company_chamber: string | null;
 training_start_date: string;
 training_end_date: string | null;
 current_training_year: number;
 vocational_school_name: string | null;
 vocational_school_address: string | null;
 school_days_per_week: number | null;
 school_schedule: string | null;
 intermediate_exam_date: string | null;
 intermediate_exam_passed: boolean | null;
 final_exam_date: string | null;
 final_exam_passed: boolean | null;
 final_grade: string | null;
 training_plan_path: string | null;
 status: string;
};
// Internship / Praktikum Data (HR+)
export type InternshipDataRow = {
 id: string;
 tenant_id: string;
 employee_id: string;
 employment_id: string | null;
 internship_type: string; // MANDATORY, VOLUNTARY, ORIENTATION
 institution_name: string | null;
 institution_type: string | null;
 study_program: string | null;
 semester: number | null;
 start_date: string;
 end_date: string;
 supervisor_id: string | null;
 supervisor_name: string | null;
 is_paid: boolean;
 monthly_compensation: number | null;
 mandatory_internship_proof_path: string | null;
 certificate_issued: boolean;
 certificate_issued_date: string | null;
 certificate_path: string | null;
 status: string;
};
// Work Student / Werkstudent Data (HR+)
export type WorkStudentDataRow = {
 id: string;
 tenant_id: string;
 employee_id: string;
 employment_id: string | null;
 university_name: string;
 study_program: string;
 current_semester: number | null;
 expected_graduation: string | null;
 enrollment_proof_path: string | null;
 enrollment_valid_until: string | null;
 max_hours_lecture_period: number;
 max_hours_semester_break: number;
 current_period_type: string; // LECTURE, BREAK
 hours_warning_threshold: number;
 status: string;
};
// Temp Worker / Leiharbeit Data (HR+)
export type TempWorkerDataRow = {
 id: string;
 tenant_id: string;
 employee_id: string;
 employment_id: string | null;
 staffing_agency_name: string;
 staffing_agency_contact: string | null;
 staffing_agency_contract_number: string | null;
 assignment_contract_start: string;
 assignment_contract_end: string | null;
 max_assignment_months: number;
 equal_pay_date: string | null;
 equal_pay_active: boolean;
 industry_surcharge_percent: number | null;
 status: string;
};
// Assignment / Einsatz (HR+)
export type EmployeeAssignmentRow = {
 id: string;
 tenant_id: string;
 employee_id: string;
 valid_from: string;
 valid_to: string | null;
 department_id: string | null;
 location_id: string | null;
 cost_center_id: string | null;
 supervisor_id: string | null;
 assignment_type: string; // INTERNAL, EXTERNAL, CLIENT_SITE
 client_company_name: string | null;
 client_location: string | null;
 client_contact: string | null;
 job_role: string | null;
 project_id: string | null;
 required_qualifications: string[];
 status: string;
 notes: string | null;
};
// Minijob Tracking (HR-Core)
export type MinijobTrackingRow = {
 id: string;
 tenant_id: string;
 employee_id: string;
 year_month: string;
 planned_hours: number;
 actual_hours: number;
 planned_earnings: number;
 actual_earnings: number;
 monthly_limit: number;
 yearly_limit: number;
 is_over_limit: boolean;
 overage_amount: number;
 ytd_earnings: number;
 status: string; // OK, WARNING, EXCEEDED
};
// Limit Warning Result
export type LimitWarning = {
 warning_type: string;
 warning_message: string;
 current_value: number;
 limit_value: number;
 severity: string; // WARNING, ERROR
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
 file_path: string | null; // Path in Supabase Storage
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
export type CostCenterRow = { id: string; code: string | null; name: string };
export type ProjectLookupRow = { id: string; code: string | null; name: string };
export type ChangeLogRow = {
 id: string;
 field_name: string;
 old_value: string | null;
 new_value: string | null;
 changed_by: string | null;
 changed_by_name?: string; // Resolved from users/employees
 changed_at: string; // ISO timestamp
};
export type PayGradeAssignmentRow = {
 id: string;
 pay_grade_definition_id: string;
 experience_level: number;
 valid_from: string;
 valid_to: string | null;
 notes: string | null;
 pay_grade_definitions: {
 code: string;
 name: string;
 collective_agreements: {
 code: string;
 name: string;
 } | null;
 } | null;
};
export type PayGradeDefinitionLookup = {
 id: string;
 code: string;
 name: string;
 agreement_code: string;
 agreement_name: string;
};
export type EffectivePayGradeValues = {
 pay_grade_code: string;
 pay_grade_name: string;
 experience_level: number;
 base_salary_monthly: number | null;
 base_salary_hourly: number | null;
 overtime_surcharge_percent: number;
 night_surcharge_percent: number;
 sunday_surcharge_percent: number;
 holiday_surcharge_percent: number;
 christmas_bonus_months: number;
 vacation_bonus_months: number;
 vacation_days_base: number;
 weekly_hours: number;
 version_name: string;
 effective_from: string;
};
export type EmployeeDetailPayload = {
 employee: EmployeeRow;
 profile: EmployeeProfileRow | null;
 employments: EmployeeEmploymentRow[];
 documents: EmployeeDocumentRow[];
 departments: LookupRow[];
 locations: LookupRow[];
 costCenters: CostCenterRow[];
 projects: ProjectLookupRow[];
 memberProjects: ProjectLookupRow[];
 managers: ManagerLookupRow[];
 customFields: CustomFieldRow[];
 customFieldValues: CustomFieldValueRow[];
 changeLog: ChangeLogRow[];
 payAssignments: PayGradeAssignmentRow[];
 payGradeDefinitions: PayGradeDefinitionLookup[];
 effectivePayValues: EffectivePayGradeValues | null;
 myRoles: string[];
 canEdit: boolean;
 managerWarning?: string; // Warning message if manager is invalid/inactive
 // Contract Type System
 contractTypes: ContractTypeRow[];
 apprenticeData: ApprenticeDataRow | null;
 internshipData: InternshipDataRow | null;
 workStudentData: WorkStudentDataRow | null;
 tempWorkerData: TempWorkerDataRow | null;
 assignments: EmployeeAssignmentRow[];
 minijobTracking: MinijobTrackingRow | null;
 limitWarnings: LimitWarning[];
 hasHrPlus: boolean;
 legalEntities: LegalEntityLookup[];
 employeeStorageFolder: string;
 employeeFilesHref: string | null;
};
