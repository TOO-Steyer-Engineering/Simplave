import "server-only";

import type { createClient } from "@/lib/database/server";
import { loadEffectiveRegionalSettings } from "@/lib/regional";

import { groupPlanRooms, progressPercent, roomProgress, type PlanPhaseRow, type PlanSectionRow } from "./site-plan-rooms";
import type {
  SiteReportEntryInput,
  SiteReportExternalCrew,
  SiteReportInput,
  SiteReportPhaseInput,
  SiteReportRoomInfo,
  SiteReportSegmentInput,
  SiteReportTaskInput,
} from "./site-report-model";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type SiteReportRow = {
  id: string;
  log_date: string;
  status: "draft" | "final" | "sent" | "signed";
  body: string;
  report_no: number | null;
  weather: string | null;
  work_hours: string | null;
  crew: SiteReportExternalCrew[];
  hidden_parts: string[];
  excluded_photo_ids: string[];
  sent_at: string | null;
  sent_to: { email: string; name?: string | null }[];
  pdf_path: string | null;
  signed_path: string | null;
  signed_at: string | null;
};

export const SITE_REPORT_COLUMNS =
  "id, log_date, status, body, report_no, weather, work_hours, crew, hidden_parts, excluded_photo_ids, sent_at, sent_to, pdf_path, signed_path, signed_at";

const CLOSED_TASK_STATUSES = ["done", "cancelled"];

/** Tagesgrenzen in UTC für einen Kalendertag in der Zeitzone des Mandanten. */
export function dayBoundsUtc(logDate: string, timeZone: string): { from: string; to: string } {
  // Versatz der Zeitzone zur Tagesmitte, damit Sommer-/Winterzeit am Wechseltag passt.
  const noon = new Date(`${logDate}T12:00:00Z`);
  const local = new Date(noon.toLocaleString("en-US", { timeZone }));
  const offsetMs = local.getTime() - noon.getTime();
  const start = new Date(new Date(`${logDate}T00:00:00Z`).getTime() - offsetMs);
  const end = new Date(start.getTime() + 24 * 3_600_000);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function asReportRow(row: Record<string, unknown>): SiteReportRow {
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  return {
    id: String(row.id),
    log_date: String(row.log_date),
    status: (["draft", "final", "sent", "signed"].includes(String(row.status)) ? row.status : "draft") as SiteReportRow["status"],
    body: typeof row.body === "string" ? row.body : "",
    report_no: typeof row.report_no === "number" ? row.report_no : null,
    weather: typeof row.weather === "string" ? row.weather : null,
    work_hours: typeof row.work_hours === "string" ? row.work_hours : null,
    crew: arr<SiteReportExternalCrew>(row.crew),
    hidden_parts: arr<string>(row.hidden_parts),
    excluded_photo_ids: arr<string>(row.excluded_photo_ids),
    sent_at: typeof row.sent_at === "string" ? row.sent_at : null,
    sent_to: arr<{ email: string; name?: string | null }>(row.sent_to),
    pdf_path: typeof row.pdf_path === "string" ? row.pdf_path : null,
    signed_path: typeof row.signed_path === "string" ? row.signed_path : null,
    signed_at: typeof row.signed_at === "string" ? row.signed_at : null,
  };
}

export type SiteReportContext = {
  input: SiteReportInput;
  report: SiteReportRow | null;
  project: { id: string; name: string; code: string; customer: string | null; tenantId: string };
  /** Vorschläge für Fremdfirmen: Firmen der Baustelle und der Räume. */
  companySuggestions: { company: string; trade: string }[];
  intlLocale: string;
};

/** Alles, was der Bericht eines Tages braucht, in einem Zug. */
export async function loadSiteReportContext(
  supabase: Supabase,
  projectId: string,
  logDate: string,
  opts: { ownCompany: string },
): Promise<SiteReportContext | null> {
  const { data: project } = await supabase
    .from("projects")
    .select("id, tenant_id, code, name, customer_name")
    .eq("id", projectId)
    .maybeSingle();
  if (!project) return null;
  const tenantId = String(project.tenant_id);
  const rs = await loadEffectiveRegionalSettings(supabase, tenantId);
  const tz = rs.timezone;
  const bounds = dayBoundsUtc(logDate, tz);

  const [reportRes, entriesRes, plansRes, segmentsRes, tasksRes, companiesRes] = await Promise.all([
    supabase.from("project_site_reports").select(SITE_REPORT_COLUMNS).eq("project_id", projectId).eq("log_date", logDate).maybeSingle(),
    supabase
      .from("project_site_log_entries")
      .select("id, occurred_at, category, events, weather, trade, plan_section_id, project_site_log_entry_attachments(id, file_path, file_name, mime_type)")
      .eq("project_id", projectId)
      .eq("log_date", logDate)
      .order("occurred_at"),
    supabase.from("project_plans").select("id").eq("project_id", projectId),
    supabase
      .from("hr_core_work_session_segments")
      .select("employee_id, started_at, ended_at, hr_core_employees(first_name, last_name)")
      .eq("project_id", projectId)
      .lt("started_at", bounds.to)
      .or(`ended_at.is.null,ended_at.gt.${bounds.from}`),
    supabase
      .from("tenant_tasks")
      .select("id, title, status, due_date, created_at, plan_section_id, assignee_user_id")
      .eq("linked_entity_type", "project")
      .eq("linked_entity_id", projectId)
      .not("status", "in", `(${CLOSED_TASK_STATUSES.join(",")})`)
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(50),
    supabase.from("project_site_companies").select("company_name, role").eq("project_id", projectId),
  ]);

  const planIds = ((plansRes.data ?? []) as { id: string }[]).map((p) => p.id);
  const { data: sectionRows } = planIds.length
    ? await supabase
        .from("project_plan_sections")
        .select("id, plan_id, page, geometry, trade, room, label, contractor_name")
        .in("plan_id", planIds)
    : { data: [] };
  const sections = ((sectionRows ?? []) as Record<string, unknown>[]).map(
    (row): PlanSectionRow => ({
      id: String(row.id),
      plan_id: String(row.plan_id),
      page: Number(row.page ?? 1),
      geometry: (row.geometry ?? { x: 0, y: 0, w: 0, h: 0 }) as PlanSectionRow["geometry"],
      trade: typeof row.trade === "string" ? row.trade : null,
      room: typeof row.room === "string" ? row.room : null,
      label: typeof row.label === "string" ? row.label : null,
      contractor_name: typeof row.contractor_name === "string" ? row.contractor_name : null,
    }),
  );
  const { data: phaseRows } = sections.length
    ? await supabase
        .from("project_trade_phases")
        .select("id, section_id, name, sort_order, status, completed_at")
        .in("section_id", sections.map((s) => s.id))
    : { data: [] };
  const phases = ((phaseRows ?? []) as Record<string, unknown>[]).map(
    (row): PlanPhaseRow => ({
      id: String(row.id),
      section_id: String(row.section_id),
      name: String(row.name ?? ""),
      sort_order: Number(row.sort_order ?? 0),
      status: (String(row.status) as PlanPhaseRow["status"]) ?? "open",
      completed_at: typeof row.completed_at === "string" ? row.completed_at : null,
    }),
  );

  // Raum und Fortschritt (je Gewerk) für jeden Abschnitt.
  const rooms: Record<string, SiteReportRoomInfo> = {};
  for (const room of groupPlanRooms(sections, phases)) {
    for (const trade of room.trades) {
      rooms[trade.sectionId] = {
        room: room.name,
        trade: trade.trade,
        percent: progressPercent(roomProgress(room, trade.trade)),
      };
    }
  }

  const entries: SiteReportEntryInput[] = ((entriesRes.data ?? []) as Record<string, unknown>[]).map((row) => {
    const files = (row.project_site_log_entry_attachments ?? []) as Record<string, unknown>[];
    return {
      id: String(row.id),
      occurredAt: String(row.occurred_at ?? ""),
      category: String(row.category ?? "event"),
      text: typeof row.events === "string" ? row.events : "",
      weather: typeof row.weather === "string" ? row.weather : null,
      trade: typeof row.trade === "string" ? row.trade : null,
      sectionId: typeof row.plan_section_id === "string" ? row.plan_section_id : null,
      photos: files
        .filter((f) => String(f.mime_type ?? "").startsWith("image/"))
        .map((f) => ({ id: String(f.id), path: String(f.file_path), name: String(f.file_name ?? "") })),
    };
  });

  const segments: SiteReportSegmentInput[] = ((segmentsRes.data ?? []) as Record<string, unknown>[]).map((row) => {
    const emp = (Array.isArray(row.hr_core_employees) ? row.hr_core_employees[0] : row.hr_core_employees) as
      | { first_name?: string; last_name?: string }
      | null;
    // Abschnitte über Mitternacht zählen nur mit dem Teil dieses Tages.
    const started = String(row.started_at) < bounds.from ? bounds.from : String(row.started_at);
    const endedRaw = typeof row.ended_at === "string" ? row.ended_at : null;
    const ended = endedRaw && endedRaw > bounds.to ? bounds.to : endedRaw;
    return {
      employeeId: String(row.employee_id),
      employeeName: [emp?.first_name, emp?.last_name].filter(Boolean).join(" "),
      startedAt: started,
      endedAt: ended,
    };
  });

  const taskRows = (tasksRes.data ?? []) as Record<string, unknown>[];
  const assigneeIds = [...new Set(taskRows.map((r) => r.assignee_user_id).filter((v): v is string => typeof v === "string"))];
  const { data: people } = assigneeIds.length
    ? await supabase.from("profiles").select("id, display_name, email").in("id", assigneeIds)
    : { data: [] };
  const nameOf = new Map(((people ?? []) as Record<string, unknown>[]).map((p) => [String(p.id), String(p.display_name || p.email || "")]));
  const openTasks: SiteReportTaskInput[] = taskRows.map((row) => ({
    id: String(row.id),
    title: String(row.title ?? ""),
    sectionId: typeof row.plan_section_id === "string" ? row.plan_section_id : null,
    assignee: typeof row.assignee_user_id === "string" ? (nameOf.get(row.assignee_user_id) ?? null) : null,
    dueDate: typeof row.due_date === "string" ? row.due_date : null,
    createdAt: String(row.created_at ?? ""),
  }));

  const phasesDone: SiteReportPhaseInput[] = phases
    .filter((p) => p.status === "done" && p.completed_at)
    .map((p) => ({ sectionId: p.section_id, name: p.name, completedAt: p.completed_at as string }));

  const report = reportRes.data ? asReportRow(reportRes.data as Record<string, unknown>) : null;

  const suggestions = new Map<string, { company: string; trade: string }>();
  for (const s of sections) {
    const company = s.contractor_name?.trim();
    if (company) suggestions.set(company.toLocaleLowerCase("de"), { company, trade: s.trade?.trim() ?? "" });
  }
  for (const c of (companiesRes.data ?? []) as Record<string, unknown>[]) {
    const company = String(c.company_name ?? "").trim();
    if (company && !suggestions.has(company.toLocaleLowerCase("de"))) {
      suggestions.set(company.toLocaleLowerCase("de"), { company, trade: String(c.role ?? "").trim() });
    }
  }

  return {
    report,
    project: {
      id: String(project.id),
      name: String(project.name ?? ""),
      code: String(project.code ?? ""),
      customer: typeof project.customer_name === "string" ? project.customer_name : null,
      tenantId,
    },
    companySuggestions: [...suggestions.values()],
    intlLocale: rs.intlLocale,
    input: {
      logDate,
      timeZone: tz,
      ownCompany: opts.ownCompany,
      entries,
      segments,
      rooms,
      phasesDone,
      openTasks,
      externalCrew: report?.crew ?? [],
      hiddenParts: report?.hidden_parts ?? [],
      excludedPhotoIds: report?.excluded_photo_ids ?? [],
      weather: report?.weather ?? null,
      workHours: report?.work_hours ?? null,
      note: report?.body ?? "",
      now: new Date().toISOString(),
    },
  };
}
