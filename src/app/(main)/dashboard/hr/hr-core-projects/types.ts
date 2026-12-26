export type HrCoreProjectRow = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  status: string;
  start_date: string | null;
  end_date: string | null;
  budget_hours: number | null;
  is_billable: boolean;
  customer_name: string | null;
};

export const HR_CORE_PROJECTS_BASE = "dashboard.personnel.hrCore.projects" as const;
