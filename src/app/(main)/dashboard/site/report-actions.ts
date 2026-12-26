"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import { copyIntoProjectFolder } from "@/lib/files/project-files-folder.server";
import { isSystemMailConfigured, sendSystemMail } from "@/lib/mail/system-mail.server";
import { hasPermission, requireProjectCapability } from "@/lib/permissions/requirePermission";
import { formatDateRegional, loadEffectiveRegionalSettings } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import {
  asReportRow,
  loadSiteReportContext,
  SITE_REPORT_COLUMNS,
  type SiteReportRow,
} from "@/lib/site-field/site-report-data.server";
import {
  buildSiteReportModel,
  DEFAULT_REPORT_MAIL_BODY,
  DEFAULT_REPORT_MAIL_SUBJECT,
  fillReportMailTemplate,
  SITE_REPORT_PARTS,
  type SiteReportExternalCrew,
} from "@/lib/site-field/site-report-model";
import { renderSiteReport } from "@/lib/site-field/site-report-render.server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function guard(projectId: string, capability: "sitelog.read" | "sitelog.write") {
  const supabase = await createClient();
  await requireProjectCapability(supabase, projectId, capability);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null, userEmail: user?.email ?? null };
}

async function displayName(supabase: Supabase, userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const { data } = await supabase.from("profiles").select("display_name, email").eq("id", userId).maybeSingle();
  return (data?.display_name as string | null) || (data?.email as string | null) || null;
}

export type SiteReportListItem = {
  logDate: string;
  status: SiteReportRow["status"];
  reportNo: number | null;
  sentAt: string | null;
  sentTo: string[];
  signedAt: string | null;
};

export async function listDailyReports(projectId: string): Promise<SiteReportListItem[]> {
  const { supabase } = await guard(projectId, "sitelog.read");
  const { data } = await supabase
    .from("project_site_reports")
    .select(SITE_REPORT_COLUMNS)
    .eq("project_id", projectId)
    .order("log_date", { ascending: false })
    .limit(60);
  return ((data ?? []) as Record<string, unknown>[]).map((raw) => {
    const row = asReportRow(raw);
    return {
      logDate: row.log_date,
      status: row.status,
      reportNo: row.report_no,
      sentAt: row.sent_at,
      sentTo: row.sent_to.map((r) => r.email),
      signedAt: row.signed_at,
    };
  });
}

export type SiteReportEditor = {
  logDate: string;
  status: SiteReportRow["status"];
  reportNo: number | null;
  locked: boolean;
  sentAt: string | null;
  sentTo: string[];
  signedAt: string | null;
  hasSigned: boolean;
  weather: string;
  workHours: string;
  weatherSuggestion: string | null;
  workHoursSuggestion: string | null;
  note: string;
  crew: SiteReportExternalCrew[];
  companySuggestions: { company: string; trade: string }[];
  hiddenParts: string[];
  photos: { id: string; url: string | null; caption: string; included: boolean }[];
  summary: {
    entries: number;
    rooms: number;
    phasesDone: number;
    obstructions: number;
    newTasks: number;
    ownPersons: number;
    ownHours: number | null;
    photos: number;
  };
  recipients: string[];
  mailSubject: string;
  mailBody: string;
  canSaveMailDefault: boolean;
  mailConfigured: boolean;
  isEmpty: boolean;
};

/** Alles für das Prüfen am Handy: Vorschlagswerte, Fotos, Empfänger, Mailtext. */
export async function loadSiteReportEditor(projectId: string, logDate: string): Promise<SiteReportEditor | null> {
  if (!DATE_RE.test(logDate)) return null;
  const { supabase } = await guard(projectId, "sitelog.read");
  const context = await loadSiteReportContext(supabase, projectId, logDate, { ownCompany: "" });
  if (!context) return null;
  const report = context.report;
  // Vorschläge ohne gespeicherte Überschreibungen berechnen.
  const suggestion = buildSiteReportModel({ ...context.input, weather: null, workHours: null, excludedPhotoIds: [], hiddenParts: [] });
  const model = buildSiteReportModel(context.input);

  const excluded = new Set(context.input.excludedPhotoIds);
  const allPhotos = context.input.entries.flatMap((entry) =>
    entry.photos.map((ph) => ({ id: ph.id, path: ph.path, caption: entry.text.trim().slice(0, 80) })),
  );
  const signed = allPhotos.length
    ? await supabase.storage.from("project-site-log").createSignedUrls(allPhotos.map((p) => p.path), 3600)
    : { data: [] };
  const urlByPath = new Map((signed.data ?? []).map((s) => [s.path ?? "", s.signedUrl]));

  const [{ data: settings }, { data: lastSent }, canSaveMailDefault, mailConfigured] = await Promise.all([
    supabase.from("tenant_settings").select("site_report_mail_subject, site_report_mail_body").eq("tenant_id", context.project.tenantId).maybeSingle(),
    supabase
      .from("project_site_reports")
      .select("sent_to")
      .eq("project_id", projectId)
      .not("sent_at", "is", null)
      .order("log_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    hasPermission(supabase, "settings.manage"),
    isSystemMailConfigured(),
  ]);
  const recipients = report?.sent_to.length
    ? report.sent_to.map((r) => r.email)
    : (((lastSent?.sent_to ?? []) as { email: string }[]).map((r) => r.email).filter(Boolean));

  const own = model.crew.find((row) => row.own);
  return {
    logDate,
    status: report?.status ?? "draft",
    reportNo: report?.report_no ?? null,
    locked: Boolean(report?.sent_at),
    sentAt: report?.sent_at ?? null,
    sentTo: report?.sent_to.map((r) => r.email) ?? [],
    signedAt: report?.signed_at ?? null,
    hasSigned: Boolean(report?.signed_path),
    weather: report?.weather ?? "",
    workHours: report?.work_hours ?? "",
    weatherSuggestion: suggestion.weather,
    workHoursSuggestion: suggestion.workHours,
    note: report?.body ?? "",
    crew: report?.crew ?? [],
    companySuggestions: context.companySuggestions,
    hiddenParts: context.input.hiddenParts.filter((p) => (SITE_REPORT_PARTS as readonly string[]).includes(p)),
    photos: allPhotos.map((p) => ({ id: p.id, url: urlByPath.get(p.path) ?? null, caption: p.caption, included: !excluded.has(p.id) })),
    summary: {
      entries: context.input.entries.length,
      rooms: new Set(context.input.entries.map((e) => e.sectionId).filter(Boolean)).size,
      phasesDone: model.progress.length,
      obstructions: model.obstructions.length,
      newTasks: model.newTasks.length,
      ownPersons: own?.persons ?? 0,
      ownHours: own?.hours ?? null,
      photos: allPhotos.length,
    },
    recipients,
    mailSubject: (settings?.site_report_mail_subject as string | null) || DEFAULT_REPORT_MAIL_SUBJECT,
    mailBody: (settings?.site_report_mail_body as string | null) || DEFAULT_REPORT_MAIL_BODY,
    canSaveMailDefault,
    mailConfigured,
    isEmpty: model.isEmpty,
  };
}

export type SiteReportDraftInput = {
  weather?: string;
  workHours?: string;
  note?: string;
  crew?: SiteReportExternalCrew[];
  hiddenParts?: string[];
  excludedPhotoIds?: string[];
};

export type SiteReportActionResult = { ok: true; reportNo?: number | null } | { ok: false; error: string };

function cleanCrew(crew: SiteReportExternalCrew[] | undefined): SiteReportExternalCrew[] | undefined {
  if (!crew) return undefined;
  return crew
    .map((c) => ({ company: String(c.company ?? "").trim().slice(0, 120), trade: String(c.trade ?? "").trim().slice(0, 80), persons: Math.max(0, Math.min(500, Math.round(Number(c.persons) || 0))) }))
    .filter((c) => c.company && c.persons > 0)
    .slice(0, 30);
}

async function upsertDraft(supabase: Supabase, projectId: string, logDate: string, userId: string | null, input: SiteReportDraftInput) {
  const { data: project } = await supabase.from("projects").select("tenant_id").eq("id", projectId).maybeSingle();
  if (!project) return { error: "siteReport.errors.failed" };
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.weather !== undefined) patch.weather = input.weather.trim().slice(0, 200) || null;
  if (input.workHours !== undefined) patch.work_hours = input.workHours.trim().slice(0, 60) || null;
  if (input.note !== undefined) patch.body = input.note.slice(0, 5000);
  const crew = cleanCrew(input.crew);
  if (crew) patch.crew = crew;
  if (input.hiddenParts) patch.hidden_parts = input.hiddenParts.filter((p) => (SITE_REPORT_PARTS as readonly string[]).includes(p));
  if (input.excludedPhotoIds) patch.excluded_photo_ids = input.excludedPhotoIds.slice(0, 200);
  const { data: existing } = await supabase
    .from("project_site_reports")
    .select("id, sent_at")
    .eq("project_id", projectId)
    .eq("log_date", logDate)
    .maybeSingle();
  if (existing?.sent_at) return { error: "siteReport.errors.locked" };
  const { error } = existing
    ? await supabase.from("project_site_reports").update(patch).eq("id", existing.id)
    : await supabase.from("project_site_reports").insert({
        tenant_id: project.tenant_id,
        project_id: projectId,
        log_date: logDate,
        status: "draft",
        body: "",
        created_by: userId,
        ...patch,
      });
  return error ? { error: "siteReport.errors.failed" } : { error: null };
}

export async function saveSiteReportDraft(projectId: string, logDate: string, input: SiteReportDraftInput): Promise<SiteReportActionResult> {
  if (!DATE_RE.test(logDate)) return { ok: false, error: "siteReport.errors.failed" };
  const { supabase, userId } = await guard(projectId, "sitelog.write");
  const res = await upsertDraft(supabase, projectId, logDate, userId, input);
  if (res.error) return { ok: false, error: res.error };
  revalidatePath(Routes.site);
  return { ok: true };
}

function textToHtml(text: string): string {
  const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5">${esc.replace(/\n/g, "<br>")}</div>`;
}

export type SendSiteReportInput = SiteReportDraftInput & {
  recipients: string[];
  subject: string;
  body: string;
  saveMailDefault?: boolean;
  /** Ohne Mail: nur festschreiben (z. B. ausgedruckt übergeben). */
  withoutMail?: boolean;
};

/**
 * Bericht festschreiben: Nummer vergeben, PDF erzeugen und ablegen, an die Bauleitung
 * schicken (Antworten an den Absender), Kopie in den Projektordner.
 */
export async function sendSiteReport(projectId: string, logDate: string, input: SendSiteReportInput): Promise<SiteReportActionResult> {
  if (!DATE_RE.test(logDate)) return { ok: false, error: "siteReport.errors.failed" };
  const { supabase, userId, userEmail } = await guard(projectId, "sitelog.write");
  const recipients = [...new Set(input.recipients.map((r) => r.trim().toLowerCase()).filter(Boolean))];
  if (!input.withoutMail) {
    if (recipients.length === 0) return { ok: false, error: "siteReport.errors.noRecipient" };
    if (recipients.some((r) => !EMAIL_RE.test(r)) || recipients.length > 10) return { ok: false, error: "siteReport.errors.badRecipient" };
    if (!(await isSystemMailConfigured())) return { ok: false, error: "siteReport.errors.mailNotConfigured" };
  }

  const saved = await upsertDraft(supabase, projectId, logDate, userId, input);
  if (saved.error) return { ok: false, error: saved.error };

  const { data: row } = await supabase
    .from("project_site_reports")
    .select("id, tenant_id")
    .eq("project_id", projectId)
    .eq("log_date", logDate)
    .maybeSingle();
  if (!row) return { ok: false, error: "siteReport.errors.failed" };
  const { data: last } = await supabase
    .from("project_site_reports")
    .select("report_no")
    .eq("project_id", projectId)
    .not("report_no", "is", null)
    .order("report_no", { ascending: false })
    .limit(1)
    .maybeSingle();
  const reportNo = ((last?.report_no as number | null) ?? 0) + 1;

  const siteLead = await displayName(supabase, userId);
  const rendered = await renderSiteReport(supabase, projectId, logDate, { reportNo, draft: false, siteLead });
  if (!rendered) return { ok: false, error: "siteReport.errors.failed" };

  const tenantId = String(row.tenant_id);
  const pdfPath = `${tenantId}/${projectId}/reports/${logDate}_Nr-${reportNo}.pdf`;
  const { error: uploadError } = await supabase.storage
    .from("project-site-log")
    .upload(pdfPath, Buffer.from(rendered.bytes), { contentType: "application/pdf", upsert: true });
  if (uploadError) return { ok: false, error: "siteReport.errors.failed" };

  if (!input.withoutMail) {
    const rs = await loadEffectiveRegionalSettings(supabase, tenantId);
    const vars = {
      projekt: [rendered.context.project.code, rendered.context.project.name].filter(Boolean).join(" "),
      datum: formatDateRegional(rs, logDate),
      nummer: String(reportNo),
      firma: rendered.companyName,
      absender: siteLead ?? "",
    };
    const subject = fillReportMailTemplate(input.subject.trim() || DEFAULT_REPORT_MAIL_SUBJECT, vars).slice(0, 250);
    const text = fillReportMailTemplate(input.body.trim() || DEFAULT_REPORT_MAIL_BODY, vars).slice(0, 10_000);
    try {
      await sendSystemMail({
        to: recipients,
        subject,
        text,
        html: textToHtml(text),
        replyTo: userEmail ?? undefined,
        bcc: userEmail ?? undefined,
        fromName: rendered.companyName || undefined,
        attachments: [{ filename: rendered.fileName, content: rendered.bytes, contentType: "application/pdf" }],
      });
    } catch (error) {
      console.warn("[site-report] Versand fehlgeschlagen", error instanceof Error ? error.message : error);
      await supabase.storage.from("project-site-log").remove([pdfPath]);
      return { ok: false, error: "siteReport.errors.mailFailed" };
    }
    if (input.saveMailDefault && (await hasPermission(supabase, "settings.manage"))) {
      await supabase
        .from("tenant_settings")
        .update({ site_report_mail_subject: input.subject.trim() || null, site_report_mail_body: input.body.trim() || null })
        .eq("tenant_id", tenantId);
    }
  }

  const { error: lockError } = await supabase
    .from("project_site_reports")
    .update({
      status: "sent",
      report_no: reportNo,
      pdf_path: pdfPath,
      sent_at: new Date().toISOString(),
      sent_by: userId,
      sent_to: recipients.map((email) => ({ email })),
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);
  if (lockError) return { ok: false, error: "siteReport.errors.failed" };

  const projectName = rendered.context.project.name;
  if (projectName) {
    const bytes = rendered.bytes;
    after(() =>
      copyIntoProjectFolder({
        projectName,
        folder: "Protokolle/Tagesberichte",
        fileName: rendered.fileName,
        body: bytes,
        contentType: "application/pdf",
      }),
    );
  }
  revalidatePath(Routes.site);
  return { ok: true, reportNo };
}
