/** Geteilte Typen für den Planungskalender (react-big-schedule). */

export type CalendarPerson = {
 kind: "EMPLOYEE" | "EXTERNAL";
 row_id: string;
 display_name: string | null;
 department_name: string | null;
 company_name: string | null;
 job_title: string | null;
 is_member: boolean;
 member_role: string | null;
 comment: string | null;
};

export type CalendarEntry = {
 id: string;
 start_date: string; // YYYY-MM-DD (inklusive)
 end_date: string; // YYYY-MM-DD (inklusive)
 employee_id: string | null;
 project_id: string | null;
 project_work_line_id?: string | null;
 type_kind: string | null;
 system_type_id: string | null;
 custom_type_id: string | null;
 note: string | null;
 cost_center_id?: string | null;
 planned_hours?: number | null;
};

export type PlanningWorkLine = {
  id: string;
  project_id: string;
  position: number;
  title: string;
};

export type ProjectRow = { id: string; code: string; name: string };

export type CostCenterRow = { id: string; label: string };

export type SystemTypeCatalogRow = {
 system_type_id: string;
 code: string;
 label: string;
 allows_project: boolean;
 sort_order: number;
 is_enabled: boolean;
 is_favorite: boolean;
 color_hex?: string | null;
 default_hours?: number | null;
};
