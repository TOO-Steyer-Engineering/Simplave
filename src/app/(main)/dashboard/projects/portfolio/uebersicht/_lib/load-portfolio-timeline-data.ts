import { createClient } from "@/lib/database/server";
import { buildPortfolioTimelineWindow } from "@/lib/projects/portfolio-timeline-window";
import { formatLocalYmd } from "@/lib/projects/project-timeline";

/** Notbremse gegen zähe Seiten — die Zeilen sind nicht virtualisiert. */
export const PORTFOLIO_TIMELINE_ROW_LIMIT = 200;

export type PortfolioTimelineRow = {
  id: string;
  name: string;
  customerName: string | null;
  status: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  milestones: PortfolioMilestone[];
};

export type PortfolioMilestone = {
  id: string;
  projectId: string;
  title: string;
  dueDate: string;
  completedAt: string | null;
};

export async function loadPortfolioTimelineData(
  fromMonth: string,
  toMonth: string,
): Promise<{ rows: PortfolioTimelineRow[]; truncated: boolean }> {
  const window = buildPortfolioTimelineWindow(fromMonth, toMonth);
  if (!window) return { rows: [], truncated: false };

  const windowStart = formatLocalYmd(new Date(window.startMs));
  const windowEnd = formatLocalYmd(new Date(window.endMs));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, name, customer_name, status, start_date, end_date, actual_start_date, actual_end_date",
    )
    // Projekte im Fenster ODER ohne Termine — Letztere sollen die Lücke zeigen.
    // actual_end_date ist bei laufenden Projekten NULL (siehe
    // projects_actual_dates_order_chk) — das muss als "noch offen, deckt also
    // jedes Fenster ab dem Ist-Start ab" behandelt werden, sonst verschwinden
    // ausgerechnet die verspäteten, noch laufenden Projekte aus der Timeline.
    .or(
      [
        `and(start_date.lte.${windowEnd},end_date.gte.${windowStart})`,
        `and(actual_start_date.lte.${windowEnd},or(actual_end_date.gte.${windowStart},actual_end_date.is.null))`,
        "start_date.is.null",
        "end_date.is.null",
      ].join(","),
    )
    .order("start_date", { ascending: true, nullsFirst: false })
    .order("name", { ascending: true })
    .limit(PORTFOLIO_TIMELINE_ROW_LIMIT + 1);

  if (error) throw new Error(error.message);

  const all = data ?? [];
  const truncated = all.length > PORTFOLIO_TIMELINE_ROW_LIMIT;

  const rows: PortfolioTimelineRow[] = all.slice(0, PORTFOLIO_TIMELINE_ROW_LIMIT).map((p) => ({
    id: String(p.id),
    name: String(p.name ?? ""),
    customerName: p.customer_name ?? null,
    status: String(p.status ?? ""),
    plannedStart: p.start_date ?? null,
    plannedEnd: p.end_date ?? null,
    actualStart: p.actual_start_date ?? null,
    actualEnd: p.actual_end_date ?? null,
    milestones: [],
  }));

  const projectIds = rows.map((r) => r.id);
  const { data: milestoneData, error: milestoneError } = projectIds.length
    ? await supabase
        .from("project_milestones")
        .select("id, project_id, title, due_date, completed_at")
        .in("project_id", projectIds)
        .not("due_date", "is", null)
    : { data: [], error: null };

  if (milestoneError) throw new Error(milestoneError.message);

  const byProject = new Map<string, PortfolioMilestone[]>();
  for (const m of milestoneData ?? []) {
    const projectId = String(m.project_id);
    const list = byProject.get(projectId) ?? [];
    list.push({
      id: String(m.id),
      projectId,
      title: String(m.title ?? ""),
      dueDate: String(m.due_date),
      completedAt: m.completed_at ?? null,
    });
    byProject.set(projectId, list);
  }

  for (const row of rows) {
    row.milestones = byProject.get(row.id) ?? [];
  }

  return { truncated, rows };
}
