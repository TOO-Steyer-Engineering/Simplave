import type { SiteLogQualityStatus } from "@/lib/projects/site-log-quality";

export type SiteLogOverviewRow = {
  project_id: string;
  project_code: string | null;
  project_name: string;
  is_active: boolean;
  last_occurred_at: string | null;
  entries_last_30_days: number;
  phase_done_count: number;
  phase_total_count: number;
  has_plan: boolean;
  quality_status: SiteLogQualityStatus;
};
