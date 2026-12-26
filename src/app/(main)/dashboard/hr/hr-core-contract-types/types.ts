export type HrContractType = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  category: string;
  default_weekly_hours: number | null;
  max_weekly_hours: number | null;
  min_weekly_hours: number | null;
  default_work_days: number;
  pay_type: string;
  monthly_limit: number | null;
  vacation_entitlement_days: number | null;
  vacation_calculation: string;
  overtime_allowed: boolean;
  flextime_allowed: boolean;
  night_work_allowed: boolean;
  weekend_work_allowed: boolean;
  requires_student_status: boolean;
  requires_training_plan: boolean;
  requires_supervisor: boolean;
  is_limited_term: boolean;
  is_system: boolean;
  is_active: boolean;
};

export type HrContractTypeFormData = Omit<HrContractType, "id" | "is_system">;

export const HR_CONTRACT_TYPE_CATEGORIES = ["STANDARD", "STUDENT", "TRAINEE", "EXTERNAL"] as const;

export const EMPTY_HR_CONTRACT_TYPE: HrContractTypeFormData = {
  code: "",
  name: "",
  description: null,
  category: "STANDARD",
  default_weekly_hours: 40,
  max_weekly_hours: null,
  min_weekly_hours: null,
  default_work_days: 5,
  pay_type: "SALARY",
  monthly_limit: null,
  vacation_entitlement_days: 30,
  vacation_calculation: "FULL",
  overtime_allowed: true,
  flextime_allowed: true,
  night_work_allowed: false,
  weekend_work_allowed: false,
  requires_student_status: false,
  requires_training_plan: false,
  requires_supervisor: false,
  is_limited_term: false,
  is_active: true,
};

export const HR_CONTRACT_TYPES_BASE = "dashboard.personnel.hrCore.contractTypes" as const;
