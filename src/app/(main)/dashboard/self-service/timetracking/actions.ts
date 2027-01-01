"use server";

import { createClient } from "@/lib/database/server";
import { loadMailAccounts } from "@/lib/mail/queries";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import { getSnapshotOrEffectiveContext } from "@/lib/company/snapshot";
import { getServerTranslator } from "@/i18n/server";
import { hasHrCoreManageRole } from "@/lib/hr/hr-roles";
import { getCurrentUserRoles } from "@/lib/server/request-context";
import { groupSegmentsByDayCustomerProject } from "@/lib/self-service/timesheet-grouping";
import { formatWorkLineLabel } from "@/lib/projects/project-work-lines";
import { fingerprintCustomerMonth } from "@/lib/self-service/timesheet-fingerprint";
import { buildTimesheetPdfModel, type TimesheetPdfModel } from "@/lib/self-service/timesheet-pdf-model";
import { renderTimesheetPdf, type TimesheetPdfLetterhead } from "@/lib/self-service/timesheet-pdf";
import { loadTenantTimeZone, resolveTimeTrackingTimeZone } from "@/lib/hr/tenant-timezone.server";
import {
  decodeSignaturePngBase64,
  isBlankSignaturePng,
} from "@/lib/self-service/timesheet-signature";
import {
  TIMESHEET_BUCKET,
  timesheetCustomerSignaturePath,
  timesheetEmployeeSignaturePath,
  timesheetObjectPrefix,
  timesheetPdfPath,
  employeeStoredSignaturePath,
} from "@/lib/self-service/timesheet-storage-paths";
import { loadPublicBrandingLogo } from "@/lib/company/branding-public-media.server";
import {
  assertTimesheetScopeInput,
  type TimesheetScope,
} from "@/lib/self-service/timesheet-scope";
import { validateTimesheetPaperFile } from "@/lib/self-service/timesheet-paper-upload";
import {
  buildTimesheetPersonalakteNote,
  buildTimesheetPersonalakteTitle,
} from "@/lib/self-service/timesheet-personalakte";
import {
  INTERNAL_CUSTOMER_ID,
  type SegmentForTimesheet,
  type TimesheetDayGroup,
} from "@/lib/self-service/timesheet-types";

const SEGMENT_SELECT_WITH_ORIGIN =
  "id, segment_type, project_id, project_work_line_id, started_at, ended_at, note, session_id, hr_core_work_sessions!inner(id, work_date, origin, started_at, ended_at, note)";

const SEGMENT_SELECT_WITHOUT_ORIGIN =
  "id, segment_type, project_id, project_work_line_id, started_at, ended_at, note, session_id, hr_core_work_sessions!inner(id, work_date, started_at, ended_at, note)";

type ProjectRow = {
  id: string;
  code: string;
  name: string;
  finance_customer_id: string | null;
};

type CustomerRow = {
  id: string;
  name: string;
};

type SessionJoin = {
  id: string;
  work_date: string;
  origin?: string;
  started_at: string;
  ended_at: string | null;
  note: string | null;
};

type SegmentDbRow = {
  id: string;
  segment_type: "INTERNAL" | "PROJECT" | "BREAK";
  project_id: string | null;
  project_work_line_id: string | null;
  started_at: string;
  ended_at: string | null;
  note: string | null;
  session_id: string;
  hr_core_work_sessions: SessionJoin;
};

type AuthEmployee = {
  id: string;
  tenant_id: string;
  first_name: string;
  last_name: string;
};

export type TimesheetActionError =
  | "AUTH"
  | "FORBIDDEN"
  | "NO_TENANT"
  | "NO_CUSTOMER"
  | "NO_LINES"
  | "BLANK_SIGNATURE"
  | "PDF_FAILED"
  | "STORAGE_FAILED"
  | "INSERT_FAILED"
  | "NOT_FOUND"
  | "INVALID_TYPE"
  | "TOO_LARGE"
  | "EMPTY";

export type TimesheetActionWarning = "PERSONALAKTE_MIRROR_FAILED";

function formatLetterheadAddress(hq: {
  countryCode: string | null;
  postalCode: string | null;
  city: string | null;
  street: string | null;
  houseNo: string | null;
}): string[] {
  const parts: string[] = [];
  const street = [hq.street, hq.houseNo].filter(Boolean).join(" ").trim();
  if (street) parts.push(street);
  const cityLine = [hq.postalCode, hq.city].filter(Boolean).join(" ").trim();
  if (cityLine) parts.push(cityLine);
  if (hq.countryCode) parts.push(hq.countryCode);
  return parts;
}

/** Firmenlogo für den Stundenzettel (nur PNG/JPEG; SVG kann das PDF nicht einbetten). */
async function loadTimesheetLogo(tenantId: string): Promise<TimesheetPdfLetterhead["logo"]> {
  try {
    const obj = await loadPublicBrandingLogo(tenantId);
    if (!obj) return undefined;
    const bytes = new Uint8Array(await obj.body.arrayBuffer());
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return { bytes, type: "png" };
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return { bytes, type: "jpg" };
    return undefined;
  } catch {
    return undefined;
  }
}

/** Hinterlegte Unterschrift des Mitarbeiters laden (null, wenn keine). */
async function loadStoredEmployeeSignature(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  employeeId: string,
): Promise<Uint8Array | null> {
  const { data, error } = await supabase.storage
    .from(TIMESHEET_BUCKET)
    .download(employeeStoredSignaturePath(tenantId, employeeId));
  if (error || !data) return null;
  const bytes = new Uint8Array(await data.arrayBuffer());
  return isBlankSignaturePng(bytes) ? null : bytes;
}

async function loadTimesheetLetterhead(tenantId: string): Promise<TimesheetPdfLetterhead | undefined> {
  try {
    const result = await getSnapshotOrEffectiveContext({
      tenantId,
      consumer: "hr_letter_pdf",
    });
    const identity =
      result.source === "snapshot" && result.snapshot
        ? result.snapshot.identity
        : result.effectiveContext?.identity;
    const hq =
      result.source === "snapshot" && result.snapshot
        ? result.snapshot.hq
        : result.effectiveContext?.hq;
    const displayName = (identity?.displayName ?? identity?.companyName ?? "").trim();
    const addressLines = hq ? formatLetterheadAddress(hq) : [];
    const logo = await loadTimesheetLogo(tenantId);
    if (!displayName && addressLines.length === 0 && !logo) return undefined;
    return { displayName, addressLines, logo };
  } catch {
    return undefined;
  }
}

function monthDateRange(year: number, month: number): { start: string; end: string } {
  const isoMonth = `${year}-${String(month).padStart(2, "0")}`;
  const lastDay = new Date(year, month, 0).getDate();
  return {
    start: `${isoMonth}-01`,
    end: `${isoMonth}-${String(lastDay).padStart(2, "0")}`,
  };
}

function projectLabel(project: ProjectRow | undefined): string | null {
  if (!project) return null;
  return project.code ? `${project.code}: ${project.name}` : project.name;
}

function mapSegments(
  rows: SegmentDbRow[],
  projects: Map<string, ProjectRow>,
  customers: Map<string, CustomerRow>,
  workLineTitles: Map<string, string>,
): SegmentForTimesheet[] {
  return rows.map((row) => {
    const session = row.hr_core_work_sessions;
    const project = row.project_id ? projects.get(row.project_id) : undefined;
    const customerId = project?.finance_customer_id ?? null;
    const customer = customerId ? customers.get(customerId) : undefined;
    const origin = session.origin === "manual" ? "manual" : "punch";
    const workLineId = row.project_work_line_id ?? null;

    return {
      id: row.id,
      workDate: session.work_date,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      segmentType: row.segment_type,
      projectId: row.project_id,
      projectName: projectLabel(project),
      workLineId,
      workLineTitle: workLineId ? (workLineTitles.get(workLineId) ?? null) : null,
      customerId,
      customerName: customer?.name ?? null,
      note: row.note ?? session.note,
      origin,
      sessionId: session.id,
      sessionStartedAt: session.started_at,
      sessionEndedAt: session.ended_at,
    };
  });
}

function fingerprintLinesForScope(
  groups: TimesheetDayGroup[],
  scope: TimesheetScope,
  customerId: string | null,
) {
  const lines: Array<{
    workDate: string;
    projectId: string | null;
    startedAt: string;
    endedAt: string;
    breakMinutes: number;
    netHours: number;
    note: string;
  }> = [];

  for (const day of groups) {
    for (const customer of day.customers) {
      if (customer.isInternal) continue;
      if (scope === "customer" && customer.customerId !== customerId) continue;
      for (const project of customer.projects) {
        for (const line of project.lines) {
          if (line.running || line.endedAt == null) continue;
          lines.push({
            workDate: day.workDate,
            projectId: line.projectId,
            startedAt: line.startedAt,
            endedAt: line.endedAt,
            breakMinutes: line.breakMinutes,
            netHours: line.netHours,
            note: line.note ?? "",
          });
        }
      }
    }
  }
  return lines;
}

async function assertCanWriteTimesheet(
  supabase: Awaited<ReturnType<typeof createClient>>,
  employeeId: string,
): Promise<
  | { ok: true; employee: AuthEmployee; userId: string; mode: "self" | "hr" }
  | { ok: false; code: TimesheetActionError }
> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "AUTH" };

  const { data: employee, error } = await supabase
    .from("hr_core_employees")
    .select("id, tenant_id, first_name, last_name, user_id")
    .eq("id", employeeId)
    .maybeSingle();

  if (error || !employee) return { ok: false, code: "FORBIDDEN" };

  const authEmployee: AuthEmployee = {
    id: employee.id,
    tenant_id: employee.tenant_id,
    first_name: employee.first_name,
    last_name: employee.last_name,
  };

  if (employee.user_id === user.id) {
    return { ok: true, userId: user.id, employee: authEmployee, mode: "self" };
  }

  const roleNames = await getCurrentUserRoles();
  if (!hasHrCoreManageRole(roleNames)) return { ok: false, code: "FORBIDDEN" };

  const sessionTenantId = await getSessionTenantId();
  if (!sessionTenantId) return { ok: false, code: "NO_TENANT" };
  if (sessionTenantId !== employee.tenant_id) return { ok: false, code: "FORBIDDEN" };

  return { ok: true, userId: user.id, employee: authEmployee, mode: "hr" };
}

async function loadMonthGroups(
  supabase: Awaited<ReturnType<typeof createClient>>,
  employeeId: string,
  periodYear: number,
  periodMonth: number,
): Promise<TimesheetDayGroup[]> {
  const { start, end } = monthDateRange(periodYear, periodMonth);

  let segmentsRes = await supabase
    .from("hr_core_work_session_segments")
    .select(SEGMENT_SELECT_WITH_ORIGIN)
    .eq("employee_id", employeeId)
    .gte("hr_core_work_sessions.work_date", start)
    .lte("hr_core_work_sessions.work_date", end)
    .order("started_at");

  if (segmentsRes.error) {
    segmentsRes = (await supabase
      .from("hr_core_work_session_segments")
      .select(SEGMENT_SELECT_WITHOUT_ORIGIN)
      .eq("employee_id", employeeId)
      .gte("hr_core_work_sessions.work_date", start)
      .lte("hr_core_work_sessions.work_date", end)
      .order("started_at")) as typeof segmentsRes;
  }
  if (segmentsRes.error) throw segmentsRes.error;

  const segmentRows = (segmentsRes.data ?? []) as unknown as SegmentDbRow[];
  const projectIds = [
    ...new Set(segmentRows.map((r) => r.project_id).filter((id): id is string => Boolean(id))),
  ];

  const projectsRes =
    projectIds.length > 0
      ? await supabase
          .from("projects")
          .select("id, code, name, finance_customer_id")
          .in("id", projectIds)
      : { data: [] as ProjectRow[], error: null };

  if (projectsRes.error) throw projectsRes.error;

  const customerIds = [
    ...new Set(
      (projectsRes.data ?? [])
        .map((p) => p.finance_customer_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const customersRes =
    customerIds.length > 0
      ? await supabase.schema("finance").from("customers").select("id, name").in("id", customerIds)
      : { data: [] as CustomerRow[], error: null };

  if (customersRes.error) throw customersRes.error;

  const projectMap = new Map((projectsRes.data ?? []).map((p) => [p.id, p as ProjectRow]));
  const customerMap = new Map((customersRes.data ?? []).map((c) => [c.id, c as CustomerRow]));
  const workLineIds = [
    ...new Set(
      segmentRows
        .map((r) => r.project_work_line_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const workLineRes =
    workLineIds.length > 0
      ? await supabase.from("project_work_lines").select("id, position, title").in("id", workLineIds)
      : { data: [] as Array<{ id: string; position: number; title: string }>, error: null };
  const workLineTitles = new Map(
    (workLineRes.data ?? []).map((row) => [
      row.id,
      formatWorkLineLabel({ position: Number(row.position), title: String(row.title) }),
    ]),
  );
  const mapped = mapSegments(segmentRows, projectMap, customerMap, workLineTitles);
  return groupSegmentsByDayCustomerProject(mapped);
}

async function loadCustomerName(
  supabase: Awaited<ReturnType<typeof createClient>>,
  customerId: string,
): Promise<string | null> {
  const { data } = await supabase
    .schema("finance")
    .from("customers")
    .select("name")
    .eq("id", customerId)
    .maybeSingle();
  return data?.name ?? null;
}

function sanitizeFilenamePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9äöüÄÖÜß._-]+/g, "_").slice(0, 60);
}

function buildPdfFilename(customerName: string, periodYear: number, periodMonth: number): string {
  const monthPadded = String(periodMonth).padStart(2, "0");
  return `Stundenzettel_${sanitizeFilenamePart(customerName)}_${periodYear}-${monthPadded}.pdf`;
}

async function removeUploadedPaths(
  supabase: Awaited<ReturnType<typeof createClient>>,
  bucket: string,
  paths: string[],
): Promise<boolean> {
  if (paths.length === 0) return true;
  const { error } = await supabase.storage.from(bucket).remove(paths);
  return !error;
}

type BuildModelResult =
  | {
      ok: true;
      groups: TimesheetDayGroup[];
      model: TimesheetPdfModel;
      fingerprint: string;
      employeeName: string;
      customerName: string;
      scope: TimesheetScope;
      customerId: string | null;
      scopeKey: string;
    }
  | { ok: false; code: TimesheetActionError };

async function buildLiveModel(
  supabase: Awaited<ReturnType<typeof createClient>>,
  employee: AuthEmployee,
  scope: TimesheetScope,
  customerId: string | null,
  periodYear: number,
  periodMonth: number,
  version: number | null,
  /** Zeitzone des Browsers; ohne Angabe die der Firma. */
  requestedTimeZone?: string,
): Promise<BuildModelResult> {
  const scopeAssert = assertTimesheetScopeInput(scope, customerId);
  if (!scopeAssert.ok) return { ok: false, code: scopeAssert.code };

  let customerName: string;
  if (scope === "customer") {
    const name = await loadCustomerName(supabase, scopeAssert.customerId!);
    if (!name) return { ok: false, code: "NO_CUSTOMER" };
    customerName = name;
  } else {
    const { t } = await getServerTranslator(employee.tenant_id);
    customerName = t("selfService.timesheet.scopeMonth");
  }

  const groups = await loadMonthGroups(supabase, employee.id, periodYear, periodMonth);
  const employeeName = `${employee.first_name} ${employee.last_name}`.trim();
  const { locale } = await getServerTranslator(employee.tenant_id);
  const timeZone = await resolveTimeTrackingTimeZone(supabase, employee.tenant_id, requestedTimeZone);
  const footerDate = new Date().toLocaleDateString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone,
  });

  const model = buildTimesheetPdfModel({
    groups,
    scope,
    customerId: scopeAssert.customerId ?? "",
    employeeName,
    customerName,
    periodYear,
    periodMonth,
    version,
    locale,
    footerDate,
    timeZone,
  });

  if ("error" in model) {
    if (model.error === "NO_CUSTOMER") return { ok: false, code: "NO_CUSTOMER" };
    return { ok: false, code: "NO_LINES" };
  }

  const fingerprint = await fingerprintCustomerMonth(
    fingerprintLinesForScope(groups, scope, scopeAssert.customerId),
  );

  return {
    ok: true,
    groups,
    model,
    fingerprint,
    employeeName,
    customerName,
    scope,
    customerId: scopeAssert.customerId,
    scopeKey: scopeAssert.scopeKey,
  };
}

async function nextTimesheetVersion(
  supabase: Awaited<ReturnType<typeof createClient>>,
  employeeId: string,
  scopeKey: string,
  periodYear: number,
  periodMonth: number,
): Promise<{ ok: true; version: number } | { ok: false; code: TimesheetActionError }> {
  const { data: versionRows, error: versionErr } = await supabase
    .from("hr_customer_timesheets")
    .select("version")
    .eq("employee_id", employeeId)
    .eq("scope_key", scopeKey)
    .eq("period_year", periodYear)
    .eq("period_month", periodMonth)
    .order("version", { ascending: false })
    .limit(1);

  if (versionErr) return { ok: false, code: "INSERT_FAILED" };
  const version = versionRows?.[0]?.version != null ? versionRows[0].version + 1 : 1;
  return { ok: true, version };
}

async function mirrorTimesheetToPersonalakte(input: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  tenantId: string;
  employeeId: string;
  timesheetId: string;
  fileBytes: Uint8Array;
  mimeType: string;
  periodYear: number;
  periodMonth: number;
  scope: TimesheetScope;
  customerName: string | null;
  version: number;
}): Promise<{ ok: true } | { ok: false }> {
  const ext =
    input.mimeType === "application/pdf"
      ? "pdf"
      : input.mimeType === "image/png"
        ? "png"
        : "jpg";
  const filePath = `${input.tenantId}/${input.employeeId}/timesheets/${Date.now()}_v${input.version}.${ext}`;

  const { error: uploadErr } = await input.supabase.storage
    .from("employee-documents")
    .upload(filePath, input.fileBytes, {
      contentType: input.mimeType,
      upsert: false,
    });
  if (uploadErr) return { ok: false };

  const title = buildTimesheetPersonalakteTitle({
    periodYear: input.periodYear,
    periodMonth: input.periodMonth,
    scope: input.scope,
    customerName: input.customerName,
    version: input.version,
  });

  const { error: insertErr } = await input.supabase.from("hr_core_employee_documents").insert({
    tenant_id: input.tenantId,
    employee_id: input.employeeId,
    category: "TIMESHEET",
    title,
    issuer: null,
    issued_at: null,
    expires_at: null,
    storage_path: null,
    file_path: filePath,
    is_private: false,
    note: buildTimesheetPersonalakteNote(input.timesheetId),
  });

  if (insertErr) {
    await removeUploadedPaths(input.supabase, "employee-documents", [filePath]);
    return { ok: false };
  }
  return { ok: true };
}

export async function downloadTimesheetPdfAction(input: {
  employeeId: string;
  scope: TimesheetScope;
  customerId: string | null;
  periodYear: number;
  periodMonth: number;
  /** Zeitzone des Browsers (IANA) für die Uhrzeiten im PDF. */
  timeZone?: string;
}): Promise<
  | { ok: true; filename: string; base64: string }
  | { ok: false; code: TimesheetActionError }
> {
  const supabase = await createClient();
  const auth = await assertCanWriteTimesheet(supabase, input.employeeId);
  if (!auth.ok) return { ok: false, code: auth.code };

  let built: BuildModelResult;
  try {
    built = await buildLiveModel(
      supabase,
      auth.employee,
      input.scope,
      input.customerId,
      input.periodYear,
      input.periodMonth,
      null,
      input.timeZone,
    );
  } catch {
    return { ok: false, code: "PDF_FAILED" };
  }
  if (!built.ok) return { ok: false, code: built.code };

  try {
    const [letterhead, employeePng] = await Promise.all([
      loadTimesheetLetterhead(auth.employee.tenant_id),
      loadStoredEmployeeSignature(supabase, auth.employee.tenant_id, input.employeeId),
    ]);
    const pdfBytes = await renderTimesheetPdf(built.model, {
      letterhead,
      employeePng: employeePng ?? undefined,
    });
    const filename = buildPdfFilename(built.customerName, input.periodYear, input.periodMonth);
    return {
      ok: true,
      filename,
      base64: Buffer.from(pdfBytes).toString("base64"),
    };
  } catch {
    return { ok: false, code: "PDF_FAILED" };
  }
}

export async function signTimesheetAction(input: {
  employeeId: string;
  scope: TimesheetScope;
  customerId: string | null;
  periodYear: number;
  periodMonth: number;
  /** Zeitzone des Browsers (IANA) für die Uhrzeiten im PDF. */
  timeZone?: string;
  customerPngBase64: string;
  /** Leer: hinterlegte Unterschrift des Mitarbeiters verwenden. */
  employeePngBase64: string;
  customerSignerName?: string;
  /** Gezeichnete Mitarbeiter-Unterschrift zusätzlich als hinterlegte speichern. */
  rememberEmployeeSignature?: boolean;
}): Promise<
  | { ok: true; version: number; warning?: TimesheetActionWarning }
  | { ok: false; code: TimesheetActionError }
> {
  const supabase = await createClient();
  const auth = await assertCanWriteTimesheet(supabase, input.employeeId);
  if (!auth.ok) return { ok: false, code: auth.code };
  if (auth.mode !== "self") return { ok: false, code: "FORBIDDEN" };

  const sessionTenantId = await getSessionTenantId();
  if (!sessionTenantId) return { ok: false, code: "NO_TENANT" };
  if (sessionTenantId !== auth.employee.tenant_id) {
    return { ok: false, code: "FORBIDDEN" };
  }

  const tenantId = auth.employee.tenant_id;

  const customerPng = decodeSignaturePngBase64(input.customerPngBase64);
  const employeePng = input.employeePngBase64
    ? decodeSignaturePngBase64(input.employeePngBase64)
    : ((await loadStoredEmployeeSignature(supabase, tenantId, input.employeeId)) ?? new Uint8Array());
  if (input.employeePngBase64 && input.rememberEmployeeSignature && !isBlankSignaturePng(employeePng)) {
    await storeEmployeeSignature(supabase, tenantId, input.employeeId, employeePng);
  }

  if (isBlankSignaturePng(customerPng) || isBlankSignaturePng(employeePng)) {
    return { ok: false, code: "BLANK_SIGNATURE" };
  }

  const scopeAssert = assertTimesheetScopeInput(input.scope, input.customerId);
  if (!scopeAssert.ok) return { ok: false, code: scopeAssert.code };

  const next = await nextTimesheetVersion(
    supabase,
    input.employeeId,
    scopeAssert.scopeKey,
    input.periodYear,
    input.periodMonth,
  );
  if (!next.ok) return next;
  const nextVersion = next.version;

  let built: BuildModelResult;
  try {
    built = await buildLiveModel(
      supabase,
      auth.employee,
      input.scope,
      input.customerId,
      input.periodYear,
      input.periodMonth,
      nextVersion,
      input.timeZone,
    );
  } catch {
    return { ok: false, code: "INSERT_FAILED" };
  }
  if (!built.ok) return { ok: false, code: built.code };

  let pdfBytes: Uint8Array;
  try {
    const letterhead = await loadTimesheetLetterhead(tenantId);
    pdfBytes = await renderTimesheetPdf(built.model, {
      customerPng,
      employeePng,
      customerSignerName: input.customerSignerName?.trim().slice(0, 80) || undefined,
      letterhead,
    });
  } catch {
    return { ok: false, code: "PDF_FAILED" };
  }

  const prefix = timesheetObjectPrefix(
    tenantId,
    input.employeeId,
    built.scopeKey,
    input.periodYear,
    input.periodMonth,
  );
  const pdfPath = timesheetPdfPath(prefix, nextVersion);
  const customerSigPath = timesheetCustomerSignaturePath(prefix, nextVersion);
  const employeeSigPath = timesheetEmployeeSignaturePath(prefix, nextVersion);
  const uploadedPaths: string[] = [];

  const upload = async (path: string, bytes: Uint8Array, contentType: string) => {
    const { error } = await supabase.storage.from(TIMESHEET_BUCKET).upload(path, bytes, {
      contentType,
      upsert: false,
    });
    if (error) throw error;
    uploadedPaths.push(path);
  };

  try {
    await upload(pdfPath, pdfBytes, "application/pdf");
    await upload(customerSigPath, customerPng, "image/png");
    await upload(employeeSigPath, employeePng, "image/png");
  } catch {
    await removeUploadedPaths(supabase, TIMESHEET_BUCKET, uploadedPaths);
    return { ok: false, code: "STORAGE_FAILED" };
  }

  const now = new Date().toISOString();
  const { data: inserted, error: insertErr } = await supabase
    .from("hr_customer_timesheets")
    .insert({
      tenant_id: tenantId,
      employee_id: input.employeeId,
      customer_id: built.customerId,
      scope: built.scope,
      scope_key: built.scopeKey,
      signing_method: "digital",
      period_year: input.periodYear,
      period_month: input.periodMonth,
      version: nextVersion,
      status: "signed",
      lines_snapshot: built.model.lines,
      content_fingerprint: built.fingerprint,
      pdf_path: pdfPath,
      customer_signed_at: now,
      employee_signed_at: now,
      customer_signature_path: customerSigPath,
      employee_signature_path: employeeSigPath,
      signed_by_user_id: auth.userId,
    })
    .select("id")
    .single();

  if (insertErr || !inserted) {
    const cleanupOk = await removeUploadedPaths(supabase, TIMESHEET_BUCKET, uploadedPaths);
    return { ok: false, code: cleanupOk ? "INSERT_FAILED" : "STORAGE_FAILED" };
  }

  const mirror = await mirrorTimesheetToPersonalakte({
    supabase,
    tenantId,
    employeeId: input.employeeId,
    timesheetId: inserted.id as string,
    fileBytes: pdfBytes,
    mimeType: "application/pdf",
    periodYear: input.periodYear,
    periodMonth: input.periodMonth,
    scope: built.scope,
    customerName: built.customerName,
    version: nextVersion,
  });

  return {
    ok: true,
    version: nextVersion,
    warning: mirror.ok ? undefined : "PERSONALAKTE_MIRROR_FAILED",
  };
}

export async function uploadSignedTimesheetPaperAction(input: {
  employeeId: string;
  scope: TimesheetScope;
  customerId: string | null;
  periodYear: number;
  periodMonth: number;
  /** Zeitzone des Browsers (IANA) für die Uhrzeiten im PDF. */
  timeZone?: string;
  fileBase64: string;
  mimeType: string;
  filename?: string;
}): Promise<
  | { ok: true; version: number; warning?: TimesheetActionWarning }
  | { ok: false; code: TimesheetActionError }
> {
  const supabase = await createClient();
  const auth = await assertCanWriteTimesheet(supabase, input.employeeId);
  if (!auth.ok) return { ok: false, code: auth.code };

  const sessionTenantId = await getSessionTenantId();
  if (!sessionTenantId) return { ok: false, code: "NO_TENANT" };
  if (sessionTenantId !== auth.employee.tenant_id) {
    return { ok: false, code: "FORBIDDEN" };
  }

  let fileBytes: Uint8Array;
  try {
    fileBytes = Buffer.from(input.fileBase64, "base64");
  } catch {
    return { ok: false, code: "EMPTY" };
  }

  const validation = validateTimesheetPaperFile({
    mimeType: input.mimeType,
    byteLength: fileBytes.byteLength,
  });
  if (!validation.ok) return { ok: false, code: validation.code };

  const scopeAssert = assertTimesheetScopeInput(input.scope, input.customerId);
  if (!scopeAssert.ok) return { ok: false, code: scopeAssert.code };

  const next = await nextTimesheetVersion(
    supabase,
    input.employeeId,
    scopeAssert.scopeKey,
    input.periodYear,
    input.periodMonth,
  );
  if (!next.ok) return next;
  const nextVersion = next.version;

  let built: BuildModelResult;
  try {
    built = await buildLiveModel(
      supabase,
      auth.employee,
      input.scope,
      input.customerId,
      input.periodYear,
      input.periodMonth,
      nextVersion,
      input.timeZone,
    );
  } catch {
    return { ok: false, code: "INSERT_FAILED" };
  }
  if (!built.ok) return { ok: false, code: built.code };

  const tenantId = auth.employee.tenant_id;
  const prefix = timesheetObjectPrefix(
    tenantId,
    input.employeeId,
    built.scopeKey,
    input.periodYear,
    input.periodMonth,
  );
  const ext =
    input.mimeType === "application/pdf"
      ? "pdf"
      : input.mimeType === "image/png"
        ? "png"
        : "jpg";
  const pdfPath = `${prefix}/v${nextVersion}-signed.${ext}`;

  const { error: uploadErr } = await supabase.storage.from(TIMESHEET_BUCKET).upload(pdfPath, fileBytes, {
    contentType: input.mimeType,
    upsert: false,
  });
  if (uploadErr) return { ok: false, code: "STORAGE_FAILED" };

  const now = new Date().toISOString();
  const { data: inserted, error: insertErr } = await supabase
    .from("hr_customer_timesheets")
    .insert({
      tenant_id: tenantId,
      employee_id: input.employeeId,
      customer_id: built.customerId,
      scope: built.scope,
      scope_key: built.scopeKey,
      signing_method: "paper",
      period_year: input.periodYear,
      period_month: input.periodMonth,
      version: nextVersion,
      status: "signed",
      lines_snapshot: built.model.lines,
      content_fingerprint: built.fingerprint,
      pdf_path: pdfPath,
      customer_signed_at: null,
      employee_signed_at: now,
      customer_signature_path: null,
      employee_signature_path: null,
      signed_by_user_id: auth.userId,
    })
    .select("id")
    .single();

  if (insertErr || !inserted) {
    await removeUploadedPaths(supabase, TIMESHEET_BUCKET, [pdfPath]);
    return { ok: false, code: "INSERT_FAILED" };
  }

  const mirror = await mirrorTimesheetToPersonalakte({
    supabase,
    tenantId,
    employeeId: input.employeeId,
    timesheetId: inserted.id as string,
    fileBytes,
    mimeType: input.mimeType,
    periodYear: input.periodYear,
    periodMonth: input.periodMonth,
    scope: built.scope,
    customerName: built.customerName,
    version: nextVersion,
  });

  return {
    ok: true,
    version: nextVersion,
    warning: mirror.ok ? undefined : "PERSONALAKTE_MIRROR_FAILED",
  };
}

export async function getTimesheetPdfUrl(
  timesheetId: string,
): Promise<{ ok: true; url: string } | { ok: false; code: TimesheetActionError }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "AUTH" };

  const { data: row, error } = await supabase
    .from("hr_customer_timesheets")
    .select("id, pdf_path, employee_id, tenant_id")
    .eq("id", timesheetId)
    .maybeSingle();

  if (error || !row) return { ok: false, code: "NOT_FOUND" };

  const { data: employee } = await supabase
    .from("hr_core_employees")
    .select("user_id, tenant_id")
    .eq("id", row.employee_id)
    .maybeSingle();

  const isSelf = employee?.user_id === user.id;
  if (!isSelf) {
    const roleNames = await getCurrentUserRoles();
    if (!hasHrCoreManageRole(roleNames)) return { ok: false, code: "FORBIDDEN" };
    const sessionTenantId = await getSessionTenantId();
    if (!sessionTenantId || sessionTenantId !== row.tenant_id) {
      return { ok: false, code: "FORBIDDEN" };
    }
  }

  const { data: signed, error: signErr } = await supabase.storage
    .from(TIMESHEET_BUCKET)
    .createSignedUrl(row.pdf_path, 3600, { download: true });

  if (signErr || !signed?.signedUrl) return { ok: false, code: "STORAGE_FAILED" };

  return { ok: true, url: signed.signedUrl };
}

export type TimesheetVersionRow = {
  id: string;
  version: number;
  created_at: string;
  pdf_path: string;
  signing_method: "digital" | "paper" | null;
};

export async function listTimesheetVersionsAction(input: {
  employeeId: string;
  scope: TimesheetScope;
  customerId: string | null;
  periodYear: number;
  periodMonth: number;
}): Promise<
  | { ok: true; versions: TimesheetVersionRow[]; latestFingerprint: string | null }
  | { ok: false; code: TimesheetActionError }
> {
  const supabase = await createClient();
  const auth = await assertCanWriteTimesheet(supabase, input.employeeId);
  if (!auth.ok) return { ok: false, code: auth.code };

  const scopeAssert = assertTimesheetScopeInput(input.scope, input.customerId);
  if (!scopeAssert.ok) return { ok: false, code: scopeAssert.code };

  const { data, error } = await supabase
    .from("hr_customer_timesheets")
    .select("id, version, created_at, pdf_path, content_fingerprint, signing_method")
    .eq("employee_id", input.employeeId)
    .eq("scope_key", scopeAssert.scopeKey)
    .eq("period_year", input.periodYear)
    .eq("period_month", input.periodMonth)
    .order("version", { ascending: false });

  if (error) return { ok: false, code: "INSERT_FAILED" };

  const versions = (data ?? []).map((row) => ({
    id: row.id as string,
    version: row.version as number,
    created_at: row.created_at as string,
    pdf_path: row.pdf_path as string,
    signing_method: (row.signing_method as "digital" | "paper" | null) ?? null,
  }));

  const latestFingerprint =
    data && data.length > 0 ? (data[0].content_fingerprint as string) : null;

  return { ok: true, versions, latestFingerprint };
}

export type PreparedTimesheetSend = {
  ok: true;
  fileName: string;
  customerName: string;
  employeeName: string;
  /** Postfächer, aus denen der Nutzer senden darf (leer: nur Teilen/PDF). */
  accounts: { id: string; email: string }[];
  /** Ansprechpartner des Kunden aus den Stammdaten (sofern lesbar). */
  contacts: { name: string; email: string }[];
  /** Für diesen Kunden hinterlegter Empfänger des Stundenzettels. */
  savedRecipient: { name: string; email: string } | null;
};

function recipientKey(customerId: string | null): string {
  return customerId && customerId !== INTERNAL_CUSTOMER_ID ? customerId : "month";
}

/** Ansprechpartner für den Stundenzettel hinterlegen (je Kunde, nur für sich selbst). */
export async function saveTimesheetRecipientAction(input: {
  employeeId: string;
  customerId: string | null;
  name: string;
  email: string;
}): Promise<{ ok: true } | { ok: false; code: TimesheetActionError }> {
  const supabase = await createClient();
  const auth = await assertCanWriteTimesheet(supabase, input.employeeId);
  if (!auth.ok) return { ok: false, code: auth.code };
  if (auth.mode !== "self") return { ok: false, code: "FORBIDDEN" };
  const email = input.email.trim().slice(0, 320);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, code: "INSERT_FAILED" };
  const { error } = await supabase.from("hr_timesheet_recipients").upsert(
    {
      tenant_id: auth.employee.tenant_id,
      employee_id: input.employeeId,
      customer_key: recipientKey(input.customerId),
      name: input.name.trim().slice(0, 120),
      email,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "employee_id,customer_key" },
  );
  return error ? { ok: false, code: "INSERT_FAILED" } : { ok: true };
}

/** „Stundenzettel senden“: Dateiname, Postfächer und Ansprechpartner des Kunden. */
export async function prepareTimesheetSendAction(input: {
  employeeId: string;
  scope: TimesheetScope;
  customerId: string | null;
  periodYear: number;
  periodMonth: number;
  /** Zeitzone des Browsers (IANA) für die Uhrzeiten im PDF. */
  timeZone?: string;
}): Promise<PreparedTimesheetSend | { ok: false; code: TimesheetActionError }> {
  const supabase = await createClient();
  const auth = await assertCanWriteTimesheet(supabase, input.employeeId);
  if (!auth.ok) return { ok: false, code: auth.code };

  let built: BuildModelResult;
  try {
    built = await buildLiveModel(
      supabase,
      auth.employee,
      input.scope,
      input.customerId,
      input.periodYear,
      input.periodMonth,
      null,
      input.timeZone,
    );
  } catch {
    return { ok: false, code: "PDF_FAILED" };
  }
  if (!built.ok) return { ok: false, code: built.code };

  const { data: userData } = await supabase.auth.getUser();
  const userId = userData?.user?.id ?? null;
  const [accounts, contacts, saved] = await Promise.all([
    userId
      ? loadMailAccounts(supabase, { purpose: "use", userId }).catch(() => [])
      : Promise.resolve([]),
    built.customerId && built.customerId !== INTERNAL_CUSTOMER_ID
      ? supabase
          .schema("finance")
          .from("customer_contacts")
          .select("name, email")
          .eq("customer_id", built.customerId)
          .not("email", "is", null)
          .order("name")
          .then(({ data }) => (data ?? []) as { name: string | null; email: string | null }[], () => [])
      : Promise.resolve([] as { name: string | null; email: string | null }[]),
    supabase
      .from("hr_timesheet_recipients")
      .select("name, email")
      .eq("employee_id", input.employeeId)
      .eq("customer_key", recipientKey(built.customerId))
      .maybeSingle()
      .then(({ data }) => (data as { name: string; email: string } | null) ?? null, () => null),
  ]);

  return {
    ok: true,
    fileName: buildPdfFilename(built.customerName, input.periodYear, input.periodMonth),
    customerName: built.customerName,
    employeeName: built.employeeName,
    accounts: accounts
      .filter((a) => a.use_role === "owner" || a.use_role === "member" || a.use_role == null)
      .map((a) => ({ id: a.id, email: a.email_address })),
    savedRecipient: saved && saved.email ? { name: saved.name ?? "", email: saved.email } : null,
    contacts: contacts.flatMap((c) => {
      const email = c.email?.trim();
      return email ? [{ name: c.name?.trim() || email, email }] : [];
    }),
  };
}


async function storeEmployeeSignature(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  employeeId: string,
  png: Uint8Array,
): Promise<boolean> {
  const path = employeeStoredSignaturePath(tenantId, employeeId);
  // Kein UPDATE-Recht im Bucket: alte Datei löschen, neue anlegen.
  await supabase.storage.from(TIMESHEET_BUCKET).remove([path]);
  const { error } = await supabase.storage.from(TIMESHEET_BUCKET).upload(path, png, {
    contentType: "image/png",
    upsert: false,
  });
  return !error;
}

/** Hinterlegte Unterschrift lesen (für Vorschau im Dialog). */
export async function getStoredSignatureAction(
  employeeId: string,
): Promise<{ ok: true; pngBase64: string | null } | { ok: false; code: TimesheetActionError }> {
  const supabase = await createClient();
  const auth = await assertCanWriteTimesheet(supabase, employeeId);
  if (!auth.ok) return { ok: false, code: auth.code };
  const png = await loadStoredEmployeeSignature(supabase, auth.employee.tenant_id, employeeId);
  return { ok: true, pngBase64: png ? `data:image/png;base64,${Buffer.from(png).toString("base64")}` : null };
}

/** Unterschrift hinterlegen (gezeichnet oder als Bild, im Browser zu PNG gemacht). Nur selbst. */
export async function saveStoredSignatureAction(input: {
  employeeId: string;
  pngBase64: string;
}): Promise<{ ok: true } | { ok: false; code: TimesheetActionError }> {
  const supabase = await createClient();
  const auth = await assertCanWriteTimesheet(supabase, input.employeeId);
  if (!auth.ok) return { ok: false, code: auth.code };
  if (auth.mode !== "self") return { ok: false, code: "FORBIDDEN" };
  const png = decodeSignaturePngBase64(input.pngBase64);
  if (isBlankSignaturePng(png)) return { ok: false, code: "BLANK_SIGNATURE" };
  if (png.byteLength > 2_000_000) return { ok: false, code: "STORAGE_FAILED" };
  const ok = await storeEmployeeSignature(supabase, auth.employee.tenant_id, input.employeeId, png);
  return ok ? { ok: true } : { ok: false, code: "STORAGE_FAILED" };
}

/** Hinterlegte Unterschrift entfernen. Nur selbst. */
export async function deleteStoredSignatureAction(
  employeeId: string,
): Promise<{ ok: true } | { ok: false; code: TimesheetActionError }> {
  const supabase = await createClient();
  const auth = await assertCanWriteTimesheet(supabase, employeeId);
  if (!auth.ok) return { ok: false, code: auth.code };
  if (auth.mode !== "self") return { ok: false, code: "FORBIDDEN" };
  const { error } = await supabase.storage
    .from(TIMESHEET_BUCKET)
    .remove([employeeStoredSignaturePath(auth.employee.tenant_id, employeeId)]);
  return error ? { ok: false, code: "STORAGE_FAILED" } : { ok: true };
}

/**
 * Stundeneinträge eines Monats lesen (eigene oder, mit Personal-Rechten, die anderer Personen der
 * Firma), dazu die unterschriebenen Fassungen je Kunde. Für die Claude-Anbindung.
 */
export async function readTimesheetMonthAction(input: {
  employeeId: string;
  periodYear: number;
  periodMonth: number;
}): Promise<
  | {
      ok: true;
      employeeName: string;
      timeZone: string;
      groups: TimesheetDayGroup[];
      signed: { scopeKey: string; version: number; createdAt: string; signingMethod: string | null }[];
    }
  | { ok: false; code: TimesheetActionError }
> {
  const supabase = await createClient();
  const auth = await assertCanWriteTimesheet(supabase, input.employeeId);
  if (!auth.ok) return { ok: false, code: auth.code };
  const groups = await loadMonthGroups(supabase, input.employeeId, input.periodYear, input.periodMonth);
  const { data } = await supabase
    .from("hr_customer_timesheets")
    .select("scope_key, version, created_at, signing_method")
    .eq("employee_id", input.employeeId)
    .eq("period_year", input.periodYear)
    .eq("period_month", input.periodMonth)
    .order("version", { ascending: false });
  return {
    ok: true,
    employeeName: `${auth.employee.first_name} ${auth.employee.last_name}`.trim(),
    timeZone: await loadTenantTimeZone(supabase, auth.employee.tenant_id),
    groups,
    signed: (data ?? []).map((row) => ({
      scopeKey: String(row.scope_key),
      version: Number(row.version),
      createdAt: String(row.created_at),
      signingMethod: (row.signing_method as string | null) ?? null,
    })),
  };
}
