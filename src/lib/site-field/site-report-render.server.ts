import "server-only";

import { loadPublicBrandingLogo } from "@/lib/company/branding-public-media.server";
import { getEffectiveCompanyContext } from "@/lib/company/effective-context";
import type { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { formatDateRegional, loadEffectiveRegionalSettings } from "@/lib/regional";

import { prepareReportImage } from "./site-report-images.server";
import { loadSiteReportContext, type SiteReportContext } from "./site-report-data.server";
import { buildSiteReportModel, type SiteReportModel } from "./site-report-model";
import { renderSiteReportPdf, type SiteReportPdfLabels, type SiteReportPdfPlanRoom } from "./site-report-pdf";
import { groupPlanRooms, parsePin, roomProgress, roomTone, type PlanPhaseRow, type PlanSectionRow } from "./site-plan-rooms";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const LABEL_KEYS: (keyof SiteReportPdfLabels)[] = [
  "title", "page", "of", "project", "client", "siteLead", "weather", "workHours", "crew", "company", "trade",
  "persons", "hours", "total", "works", "time", "room", "work", "phaseDone", "obstructions", "newTasks",
  "openTasks", "task", "assignee", "due", "photos", "progress", "phase", "roomStatus", "plan", "note",
  "signLead", "signClient", "nothing", "draft",
];

const MAX_PHOTOS = 12;

export type RenderedSiteReport = {
  bytes: Uint8Array;
  model: SiteReportModel;
  context: SiteReportContext;
  companyName: string;
  fileName: string;
};

function hexColor(value: string | null | undefined): string {
  return value && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim() : "#2f5d8a";
}

/** Grundriss mit den Räumen des Tages: erster Bildplan, auf dem heute etwas passiert ist. */
async function loadReportPlan(
  supabase: Supabase,
  projectId: string,
  model: SiteReportModel,
  touchedSectionIds: Set<string>,
  pins: Map<string, { x: number; y: number; page: number; sectionId: string }>,
) {
  const { data: plans } = await supabase
    .from("project_plans")
    .select("id, name, kind, file_path, storage_bucket")
    .eq("project_id", projectId)
    .eq("kind", "image")
    .order("created_at");
  for (const plan of (plans ?? []) as Record<string, unknown>[]) {
    const { data: sectionRows } = await supabase
      .from("project_plan_sections")
      .select("id, plan_id, page, geometry, trade, room, label, contractor_name")
      .eq("plan_id", String(plan.id))
      .eq("page", 1);
    const sections = (sectionRows ?? []) as unknown as PlanSectionRow[];
    if (!sections.some((s) => touchedSectionIds.has(s.id))) continue;
    const { data: phaseRows } = await supabase
      .from("project_trade_phases")
      .select("id, section_id, name, sort_order, status, completed_at")
      .in("section_id", sections.map((s) => s.id));
    const rooms = groupPlanRooms(sections, (phaseRows ?? []) as unknown as PlanPhaseRow[]);
    const { data: file } = await supabase.storage
      .from(String(plan.storage_bucket ?? "project-plans"))
      .download(String(plan.file_path));
    if (!file) continue;
    const prepared = await prepareReportImage(new Uint8Array(await file.arrayBuffer()), 1800);
    if (!prepared) continue;
    const sectionIds = new Set(sections.map((s) => s.id));
    const pdfRooms: SiteReportPdfPlanRoom[] = rooms.map((room) => ({
      name: room.name,
      ...room.geometry,
      tone: roomTone(roomProgress(room, null)),
    }));
    const planPins = [...model.works, ...model.newTasks]
      .filter((row) => row.no !== null)
      .map((row) => {
        const key = "sourceId" in row ? row.sourceId : row.id;
        const pin = pins.get(key);
        if (!pin || !sectionIds.has(pin.sectionId) || pin.page !== 1) return null;
        return { no: row.no as number, x: pin.x, y: pin.y };
      })
      .filter((p): p is { no: number; x: number; y: number } => p !== null);
    return {
      name: String(plan.name ?? ""),
      src: `https://report.local/plan/${String(plan.id)}.jpg`,
      data: prepared.data,
      aspect: prepared.width / Math.max(1, prepared.height),
      rooms: pdfRooms,
      pins: planPins,
    };
  }
  return null;
}

/**
 * Bericht eines Tages als PDF. `reportNo` null: Vorschau (Entwurf) ohne Nummer.
 */
export async function renderSiteReport(
  supabase: Supabase,
  projectId: string,
  logDate: string,
  opts: { reportNo: number | null; draft: boolean; siteLead: string | null },
): Promise<RenderedSiteReport | null> {
  const { data: project } = await supabase.from("projects").select("tenant_id").eq("id", projectId).maybeSingle();
  if (!project) return null;
  const tenantId = String(project.tenant_id);
  const company = await getEffectiveCompanyContext({ tenantId, consumer: "project_document" });
  const companyName = company.identity.displayName || company.identity.companyName || company.legalEntity.name || "";
  const context = await loadSiteReportContext(supabase, projectId, logDate, { ownCompany: companyName });
  if (!context) return null;
  const model = buildSiteReportModel(context.input);
  const rs = await loadEffectiveRegionalSettings(supabase, tenantId);
  const { t } = await getServerTranslator(tenantId);
  const labels = Object.fromEntries(LABEL_KEYS.map((k) => [k, t(`siteReport.pdf.${k}`)])) as SiteReportPdfLabels;

  // Fotos laden und verkleinern (höchstens zwölf, in Reihenfolge der Nummern).
  const photos: { id: string; src: string; data: Uint8Array; no: number; caption: string }[] = [];
  if (model.parts.photos) {
    for (const ph of model.photos.slice(0, MAX_PHOTOS)) {
      const { data: file } = await supabase.storage.from("project-site-log").download(ph.path);
      if (!file) continue;
      const prepared = await prepareReportImage(new Uint8Array(await file.arrayBuffer()));
      if (!prepared) continue;
      photos.push({ id: ph.id, src: `https://report.local/photo/${ph.id}.jpg`, data: prepared.data, no: ph.no, caption: ph.caption });
    }
  }

  // Stellen im Plan für Einträge und Aufgaben des Tages.
  const pins = new Map<string, { x: number; y: number; page: number; sectionId: string }>();
  const entryIds = context.input.entries.map((e) => e.id);
  const taskIds = model.newTasks.map((task) => task.id);
  const [entryPins, taskPins] = await Promise.all([
    entryIds.length
      ? supabase.from("project_site_log_entries").select("id, plan_section_id, plan_pin").in("id", entryIds)
      : Promise.resolve({ data: [] }),
    taskIds.length ? supabase.from("tenant_tasks").select("id, plan_section_id, plan_pin").in("id", taskIds) : Promise.resolve({ data: [] }),
  ]);
  for (const row of [...((entryPins.data ?? []) as Record<string, unknown>[]), ...((taskPins.data ?? []) as Record<string, unknown>[])]) {
    const pin = parsePin(row.plan_pin);
    if (pin && typeof row.plan_section_id === "string") pins.set(String(row.id), { ...pin, sectionId: row.plan_section_id });
  }
  const touched = new Set<string>([
    ...context.input.entries.map((e) => e.sectionId).filter((v): v is string => Boolean(v)),
    ...context.input.phasesDone.map((p) => p.sectionId),
  ]);
  const plan = model.parts.plan ? await loadReportPlan(supabase, projectId, model, touched, pins) : null;

  let logo: { src: string; data: Uint8Array } | null = null;
  try {
    const raw = await loadPublicBrandingLogo(tenantId);
    if (raw) {
      const prepared = await prepareReportImage(new Uint8Array(await raw.body.arrayBuffer()), 400);
      if (prepared) logo = { src: "https://report.local/logo.jpg", data: prepared.data };
    }
  } catch {
    logo = null;
  }

  const hq = company.hq;
  const addressLine = [
    [hq.street, hq.houseNo].filter(Boolean).join(" "),
    [hq.postalCode, hq.city].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(" · ");
  const legal = company.legalEntity;
  const legalLine = [
    legal.name || companyName,
    legal.commercialRegister,
    legal.vatId ? `${t("siteReport.pdf.vatId")} ${legal.vatId}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const dateLong = new Intl.DateTimeFormat(rs.intlLocale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${logDate}T12:00:00Z`));

  const bytes = await renderSiteReportPdf({
    model,
    labels,
    reportNo: opts.reportNo,
    dateLong,
    company: { name: companyName, addressLine, legalLine, logo },
    brandColor: hexColor(company.branding.primaryColor),
    project: {
      label: [context.project.code, context.project.name].filter(Boolean).join(" "),
      client: context.project.customer,
      address: null,
    },
    siteLead: opts.siteLead,
    photos,
    plan,
    formatDate: (iso) => formatDateRegional(rs, iso),
    draft: opts.draft,
  });

  const stem = opts.reportNo !== null ? `Bautagesbericht_Nr-${opts.reportNo}_${logDate}` : `Bautagesbericht_Entwurf_${logDate}`;
  const projectStem = (context.project.code || context.project.name).replace(/[^\p{L}\p{N}._-]+/gu, "-").slice(0, 40);
  return { bytes, model, context, companyName, fileName: `${stem}_${projectStem}.pdf` };
}
