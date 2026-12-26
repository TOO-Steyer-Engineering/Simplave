export type ProjectStatusReportRow = {
  project_id: string;
  project_name: string;
  project_code: string | null;
  project_status: string | null;
  last_reported_at: string | null;
  last_status: string | null;
  last_note: string | null;
};
