"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import { copyIntoProjectFolder } from "@/lib/files/project-files-folder.server";
import { completeRow, type TimesheetReportRow } from "@/lib/hr/timesheet-report/parse";
import { hasPermission } from "@/lib/permissions/permission-checks";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

const MAX_REPORT_BYTES = 15 * 1024 * 1024;

export type TimesheetReportAnalysis =
  | {
      ok: true;
      personName: string | null;
      suggestedEmployeeId: string | null;
      rows: TimesheetReportRow[];
      source: "ai" | "text";
      aiError: string | null;
    }
  | { ok: false; error: string };

export type TimesheetReportSaveResult =
  | { ok: true; saved: number; skipped: string[]; fileStored: boolean }
  | { ok: false; error: string };

async function manageContext() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  if (!(await hasPermission(supabase, "projects.manage"))) return null;
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return null;
  return { supabase, tenantId };
}

type MemberRow = { employee_id: string; first_name: string; last_name: string };

async function loadMembers(
  supabase: Awaited<ReturnType<typeof createClient>>,
  projectId: string,
): Promise<MemberRow[]> {
  const { data: members } = await supabase
    .from("project_members")
    .select("employee_id")
    .eq("project_id", projectId);
  const ids = [...new Set((members ?? []).map((m) => String(m.employee_id)))];
  if (ids.length === 0) return [];
  const { data: employees } = await supabase
    .from("hr_core_employees")
    .select("id, first_name, last_name")
    .in("id", ids);
  return (employees ?? []).map((e) => ({
    employee_id: String(e.id),
    first_name: String(e.first_name ?? ""),
    last_name: String(e.last_name ?? ""),
  }));
}

/** Name vom Bericht einem Projektmitglied zuordnen (Vor- und Nachname, Reihenfolge egal). */
function matchMember(members: MemberRow[], personName: string | null): string | null {
  if (!personName) return null;
  const tokens = personName.toLocaleLowerCase().split(/[\s,]+/).filter((t) => t.length > 1);
  const hits = members.filter((m) => {
    const last = m.last_name.toLocaleLowerCase();
    const first = m.first_name.toLocaleLowerCase();
    return last && tokens.includes(last) && (!first || tokens.includes(first) || tokens.length === 1);
  });
  return hits.length === 1 ? hits[0]!.employee_id : null;
}

/** Stundenbericht lesen; legt nichts an. Der Dialog zeigt die Zeilen zum Prüfen. */
export async function analyzeTimesheetReport(formData: FormData): Promise<TimesheetReportAnalysis> {
  const ctx = await manageContext();
  if (!ctx) return { ok: false, error: "forbidden" };
  const projectId = String(formData.get("projectId") ?? "");
  const file = formData.get("file");
  if (!projectId || !(file instanceof File) || file.size === 0) return { ok: false, error: "file_missing" };
  if (file.size > MAX_REPORT_BYTES) return { ok: false, error: "file_too_large" };

  const { extractTimesheetReport, TimesheetReportExtractionError } = await import(
    "@/lib/hr/timesheet-report/extract.server"
  );
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const { report, model, aiError } = await extractTimesheetReport(buffer, file.type || "application/pdf");
    const members = await loadMembers(ctx.supabase, projectId);
    return {
      ok: true,
      personName: report.personName,
      suggestedEmployeeId: matchMember(members, report.personName),
      rows: report.rows,
      source: model.startsWith("text-search") ? "text" : "ai",
      aiError: aiError ?? null,
    };
  } catch (err) {
    console.error("[timesheet-report] analyze failed", err);
    if (err instanceof TimesheetReportExtractionError) return { ok: false, error: err.code };
    return { ok: false, error: "failed" };
  }
}

function sanitizeRows(raw: unknown): TimesheetReportRow[] {
  if (!Array.isArray(raw)) return [];
  const rows: TimesheetReportRow[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const date = typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : null;
    if (!date || seen.has(date)) continue;
    const time = (v: unknown) => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : null);
    const row = completeRow({
      date,
      start: time(r.start),
      end: time(r.end),
      breakMinutes: Number(r.breakMinutes) || 0,
      hours: Number(r.hours) || 0,
      note: typeof r.note === "string" && r.note.trim() ? r.note.trim().slice(0, 300) : null,
    });
    if (row.hours <= 0) continue;
    seen.add(date);
    rows.push(row);
  }
  return rows;
}

/**
 * Geprüfte Zeilen als Zeiteinträge auf das Projekt buchen und den Bericht im Intern-Bereich des
 * Projektordners ablegen. Freigegebene Tage oder Tage, die schon auf ein anderes Projekt gebucht
 * sind, bleiben unangetastet und werden zurückgemeldet.
 */
export async function saveTimesheetReport(formData: FormData): Promise<TimesheetReportSaveResult> {
  const ctx = await manageContext();
  if (!ctx) return { ok: false, error: "forbidden" };
  const { supabase, tenantId } = ctx;
  const projectId = String(formData.get("projectId") ?? "");
  const employeeId = String(formData.get("employeeId") ?? "");
  let rows: TimesheetReportRow[] = [];
  try {
    rows = sanitizeRows(JSON.parse(String(formData.get("rows") ?? "[]")));
  } catch {
    return { ok: false, error: "rows_invalid" };
  }
  if (!projectId || !employeeId) return { ok: false, error: "missing_fields" };
  if (rows.length === 0) return { ok: false, error: "no_rows" };

  const members = await loadMembers(supabase, projectId);
  const member = members.find((m) => m.employee_id === employeeId);
  if (!member) return { ok: false, error: "not_member" };

  const { data: existing } = await supabase
    .from("hr_core_time_entries")
    .select("entry_date, is_approved, project_id")
    .eq("employee_id", employeeId)
    .in(
      "entry_date",
      rows.map((r) => r.date),
    );
  const blocked = new Set(
    (existing ?? [])
      // Freigegeben, anderes Projekt oder gestempelter Tag (Tageszeile ohne Projekt): nicht anfassen.
      .filter((e) => e.is_approved === true || e.project_id !== projectId)
      .map((e) => String(e.entry_date)),
  );
  const toSave = rows.filter((r) => !blocked.has(r.date));
  const skipped = rows.filter((r) => blocked.has(r.date)).map((r) => r.date);

  if (toSave.length > 0) {
    const { error } = await supabase.from("hr_core_time_entries").upsert(
      toSave.map((r) => ({
        tenant_id: tenantId,
        employee_id: employeeId,
        entry_date: r.date,
        start_time: r.start,
        end_time: r.end,
        break_minutes: r.breakMinutes,
        worked_hours: r.hours,
        entry_type: "WORK",
        project_id: projectId,
        description: r.note,
        note: "Stundenbericht",
        updated_at: new Date().toISOString(),
      })),
      { onConflict: "employee_id,entry_date" },
    );
    if (error) {
      console.error("[timesheet-report] save failed", error.message);
      return { ok: false, error: "save_failed" };
    }
  }

  let fileStored = false;
  const file = formData.get("file");
  if (file instanceof File && file.size > 0 && file.size <= MAX_REPORT_BYTES) {
    const { data: project } = await supabase.from("projects").select("name").eq("id", projectId).maybeSingle();
    const projectName = typeof project?.name === "string" ? project.name : "";
    if (projectName) {
      const dates = rows.map((r) => r.date).sort();
      const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")) : "";
      fileStored = await copyIntoProjectFolder({
        projectName,
        folder: "Stundenberichte",
        fileName: `${dates[0]}_${dates[dates.length - 1]} ${member.last_name} ${member.first_name}${ext}`,
        body: new Uint8Array(await file.arrayBuffer()),
        contentType: file.type || "application/octet-stream",
        intern: true,
      });
    }
  }

  revalidatePath(`/dashboard/projects/${projectId}`);
  return { ok: true, saved: toSave.length, skipped, fileStored };
}
