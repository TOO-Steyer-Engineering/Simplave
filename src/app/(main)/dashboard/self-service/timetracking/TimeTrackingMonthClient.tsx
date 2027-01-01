"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, FileDown, Loader2, Mail, Pencil, PenLine, SlidersHorizontal, Trash2, Upload } from "lucide-react";
import { useAreaCreateActionBridge, useRegisterAreaCreateActions } from "@/components/shell/AreaCreateContext";
import type { AreaCreateAction } from "@/lib/shell/filter-area-create-actions";
import { TimesheetSendDialog } from "./TimesheetSendDialog";
import { MySignatureDialog } from "./MySignatureDialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { MonthPicker } from "@/components/ui/month-picker";
import { NativeSelect } from "@/components/ui/native-select";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  AppTableContextRow,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { GroupedListSkeleton } from "@/components/ui/loading-skeletons";
import { useIsMobile } from "@/hooks/use-mobile";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { useI18n } from "@/i18n/I18nProvider";
import { formatWorkLineLabel } from "@/lib/projects/project-work-lines";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { cn } from "@/lib/utils";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_CELL_MUTED_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_WIDTH_CLASS,
} from "@/lib/ui/list-table-patterns";
import {
  collectTimesheetExportBlockers,
  filterGroupsByCustomer,
  groupSegmentsByDayCustomerProject,
  hasClosedExportLines,
} from "@/lib/self-service/timesheet-grouping";
import {
  fingerprintCustomerMonth,
  isTimesheetDirty,
} from "@/lib/self-service/timesheet-fingerprint";
import {
  INTERNAL_CUSTOMER_ID,
  type SegmentForTimesheet,
  type TimesheetDayGroup,
  type TimesheetLine,
  type TimesheetOrigin,
} from "@/lib/self-service/timesheet-types";
import {
  ManualTimeEntryDialog,
  type ManualEntryDialogState,
} from "./ManualTimeEntryDialog";
import { TimesheetSignDialog } from "./TimesheetSignDialog";
import { TimesheetPaperUploadDialog } from "./TimesheetPaperUploadDialog";
import {
  downloadTimesheetPdfAction,
  getTimesheetPdfUrl,
  listTimesheetVersionsAction,
  type TimesheetVersionRow,
} from "./actions";
import type { TimesheetScope } from "@/lib/self-service/timesheet-scope";
import { formatCompactDay, formatWeekRange, groupDaysByIsoWeek } from "@/lib/self-service/timesheet-weeks";
import { browserTimeZone } from "@/lib/regional/browser-time-zone";

const TS = "selfService.timesheet";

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
  project_work_line_id?: string | null;
  started_at: string;
  ended_at: string | null;
  note: string | null;
  session_id: string;
  hr_core_work_sessions: SessionJoin;
};

const SEGMENT_SELECT_WITH_ORIGIN =
  "id, segment_type, project_id, project_work_line_id, started_at, ended_at, note, session_id, hr_core_work_sessions!inner(id, work_date, origin, started_at, ended_at, note)";

const SEGMENT_SELECT_WITHOUT_ORIGIN =
  "id, segment_type, project_id, project_work_line_id, started_at, ended_at, note, session_id, hr_core_work_sessions!inner(id, work_date, started_at, ended_at, note)";

const ACTION_ADD_ROW: AreaCreateAction = {
  id: "timesheet.addRow",
  areaKey: "personal",
  labelKey: "selfService.timesheet.addRow",
  permissionAnyOf: [],
};
const ACTION_SEND: AreaCreateAction = {
  id: "timesheet.send",
  areaKey: "personal",
  labelKey: "selfService.timesheet.send.menu",
  permissionAnyOf: [],
};
const ACTION_SIGN: AreaCreateAction = {
  id: "timesheet.sign",
  areaKey: "personal",
  labelKey: "selfService.timesheet.sign",
  permissionAnyOf: [],
};
const ACTION_MY_SIGNATURE: AreaCreateAction = {
  id: "timesheet.mySignature",
  areaKey: "personal",
  labelKey: "selfService.timesheet.mySignature.title",
  permissionAnyOf: [],
};
const ACTION_PAPER: AreaCreateAction = {
  id: "timesheet.paper",
  areaKey: "personal",
  labelKey: "selfService.timesheet.uploadPaper",
  permissionAnyOf: [],
};

function shiftIsoMonth(isoMonth: string, delta: number): string {
  const [year, month] = isoMonth.split("-").map(Number);
  const d = new Date(year, month - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function currentIsoMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function monthDateRange(isoMonth: string): { start: string; end: string } {
  const [year, month] = isoMonth.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    start: `${isoMonth}-01`,
    end: `${isoMonth}-${String(lastDay).padStart(2, "0")}`,
  };
}

const TABLE_COL_SPAN = 10;

function formatWorkDate(workDate: string, locale: string): string {
  const d = new Date(`${workDate}T12:00:00`);
  return d.toLocaleDateString(locale, {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function projectLabel(project: ProjectRow | undefined): string | null {
  if (!project) return null;
  return `${project.code}: ${project.name}`;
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
    const origin: TimesheetOrigin =
      session.origin === "manual" ? "manual" : "punch";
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

function customerOptionsFromGroups(
  groups: TimesheetDayGroup[],
  internalLabel: string,
): Array<{ id: string; name: string }> {
  const map = new Map<string, string>();
  for (const day of groups) {
    for (const customer of day.customers) {
      if (customer.isInternal) {
        map.set(INTERNAL_CUSTOMER_ID, internalLabel);
      } else {
        map.set(customer.customerId, customer.customerName);
      }
    }
  }
  return [...map.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}

function mapManualDeleteRpcError(message: string, t: (key: string) => string): string | null {
  if (message.includes("PUNCH_MANUAL_INVALID_RANGE")) {
    return t(`${TS}.errors.endBeforeStart`);
  }
  if (message.includes("PUNCH_MANUAL_BREAK_TOO_LONG")) {
    return t(`${TS}.errors.breakTooLong`);
  }
  if (message.includes("PUNCH_MANUAL_OVERLAP")) {
    return t(`${TS}.errors.overlap`);
  }
  return null;
}

function fingerprintLinesForScope(
  groups: TimesheetDayGroup[],
  scope: TimesheetScope,
  customerId: string,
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

/** Uhrzeit ohne Sekunden (08:00). */
function hhmm(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function TimeTrackingMonthClient({ employeeId }: { employeeId: string }) {
  const { t, locale } = useI18n();
  const isMobile = useIsMobile();
  const fmt = useRegionalFormatters();
  const [month, setMonth] = React.useState(currentIsoMonth);
  const [projectFilter, setProjectFilter] = React.useState("");
  const [wantSign, setWantSign] = React.useState(false);
  const [scope, setScope] = React.useState<TimesheetScope>("customer");
  const [customerId, setCustomerId] = React.useState("");
  const [today, setToday] = React.useState<string | null>(null);
  const [groups, setGroups] = React.useState<TimesheetDayGroup[]>([]);
  const [segments, setSegments] = React.useState<SegmentForTimesheet[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [projects, setProjects] = React.useState<ProjectRow[]>([]);
  const [dialogState, setDialogState] = React.useState<ManualEntryDialogState>(null);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  // Löschen erst nach Rückfrage (Papierkorb, Rechtsklick).
  const [deleteTarget, setDeleteTarget] = React.useState<TimesheetLine | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [signOpen, setSignOpen] = React.useState(false);
  const [paperOpen, setPaperOpen] = React.useState(false);
  const [sendOpen, setSendOpen] = React.useState(false);
  const [mySignatureOpen, setMySignatureOpen] = React.useState(false);
  const [pdfLoading, setPdfLoading] = React.useState(false);
  const [exportError, setExportError] = React.useState<string | null>(null);
  const [versions, setVersions] = React.useState<TimesheetVersionRow[]>([]);
  const [signedFingerprint, setSignedFingerprint] = React.useState<string | null>(null);
  const [latestVersion, setLatestVersion] = React.useState(0);
  const supabaseRef = React.useRef<ReturnType<typeof createSupabaseClient> | null>(null);

  const [periodYear, periodMonth] = React.useMemo(() => {
    const [year, mon] = month.split("-").map(Number);
    return [year, mon] as const;
  }, [month]);

  const loadMonth = React.useCallback(async () => {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    setLoading(true);
    setLoadError(null);
    try {
      const { data: tenantToday } = await supabase.rpc("hr_punch_today", {
        p_employee_id: employeeId,
      });
      if (typeof tenantToday === "string" && tenantToday) {
        setToday(tenantToday);
      }

      const { start, end } = monthDateRange(month);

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
      setSegments(mapped);
      setGroups(groupSegmentsByDayCustomerProject(mapped));
    } catch (err) {
      console.error("Failed to load month timesheet", err);
      setLoadError(t("selfService.punch.loadFailed"));
      setGroups([]);
      setSegments([]);
    } finally {
      setLoading(false);
    }
  }, [employeeId, month, t]);

  const loadProjects = React.useCallback(async () => {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    try {
      // Nur Projekte, auf die dieser Benutzer buchen darf (Mitglied oder Projekt-/Personalrechte).
      const { data, error } = await supabase.rpc("hr_bookable_projects");
      if (error) throw error;
      setProjects((data ?? []) as ProjectRow[]);
    } catch (err) {
      console.error("Failed to load projects for manual entry", err);
      setProjects([]);
    }
  }, []);

  React.useEffect(() => {
    supabaseRef.current = createSupabaseClient();
    void loadMonth();
    void loadProjects();
  }, [loadMonth, loadProjects]);

  React.useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const monthParam = q.get("month");
    if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) setMonth(monthParam);
    const projectParam = q.get("projectId");
    if (projectParam) setProjectFilter(projectParam);
    if (q.get("sign") === "1") setWantSign(true);
    // Aus „Heute“ → „Zeit manuell eintragen“: Fenster „Zeile anlegen“ für heute öffnen.
    if (q.get("neu") === "1") {
      const now = new Date();
      const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      setDialogState({ mode: "create", workDate: day });
    }
  }, []);

  const defaultWorkDate = React.useMemo(() => {
    if (today && today.startsWith(month)) return today;
    return `${month}-01`;
  }, [month, today]);

  const defaultWorkDateRef = React.useRef(defaultWorkDate);
  defaultWorkDateRef.current = defaultWorkDate;

  function openCreateDialog() {
    setDialogState({ mode: "create", workDate: defaultWorkDate });
  }

  function openEditDialog(workDate: string, line: TimesheetLine) {
    setDialogState({ mode: "edit", workDate, line });
  }

  async function deleteLine(line: TimesheetLine) {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    setDeleteError(null);
    try {
      // Manuelle Zeilen wie bisher; gestempelte (abgeschlossene) über hr_punch_session_delete.
      const { error } = await supabase.rpc(
        line.origin === "manual" ? "hr_punch_manual_delete" : "hr_punch_session_delete",
        { p_session_id: line.sessionId },
      );
      if (error) throw error;
      await loadMonth();
    } catch (err) {
      console.error("Failed to delete manual time entry", err);
      const raw = err instanceof Error ? err.message : String(err);
      setDeleteError(mapManualDeleteRpcError(raw, t) ?? t(`${TS}.errors.deleteFailed`));
    }
  }

  const filteredGroups = React.useMemo(() => {
    let next = filterGroupsByCustomer(groups, scope === "month" ? "" : customerId);
    if (projectFilter) {
      next = next
        .map((day) => ({
          ...day,
          customers: day.customers
            .map((customer) => ({
              ...customer,
              projects: customer.projects.filter((project) => project.projectId === projectFilter),
            }))
            .filter((customer) => customer.projects.length > 0),
        }))
        .filter((day) => day.customers.length > 0);
    }
    return next;
  }, [groups, customerId, scope, projectFilter]);

  const monthWeeks = React.useMemo(() => groupDaysByIsoWeek(filteredGroups), [filteredGroups]);
  const monthHours = React.useMemo(
    () => Math.round(monthWeeks.reduce((sum, w) => sum + w.hours, 0) * 100) / 100,
    [monthWeeks],
  );
  const monthLabel = React.useMemo(
    () => new Date(periodYear, periodMonth - 1, 1).toLocaleDateString(locale, { month: "long", year: "numeric" }),
    [periodYear, periodMonth, locale],
  );

  const filtersActive = (scope === "customer" && Boolean(customerId)) || Boolean(projectFilter);

  const customerOptions = React.useMemo(
    () => customerOptionsFromGroups(groups, t(`${TS}.internalCustomer`)),
    [groups, t],
  );

  const showExportBar =
    scope === "month" || (customerId !== "" && customerId !== INTERNAL_CUSTOMER_ID);

  // „+ Neu“ in der Fußleiste: Zeile anlegen, Stundenzettel senden (und unterschreiben).
  useRegisterAreaCreateActions(
    showExportBar
      ? [ACTION_ADD_ROW, ACTION_SEND, ACTION_SIGN, ACTION_PAPER, ACTION_MY_SIGNATURE]
      : [ACTION_ADD_ROW, ACTION_SEND, ACTION_MY_SIGNATURE],
  );
  useAreaCreateActionBridge(
    ACTION_MY_SIGNATURE.id,
    React.useCallback(() => setMySignatureOpen(true), []),
  );
  useAreaCreateActionBridge(
    ACTION_ADD_ROW.id,
    React.useCallback(() => setDialogState({ mode: "create", workDate: defaultWorkDateRef.current }), []),
  );
  useAreaCreateActionBridge(
    ACTION_SEND.id,
    React.useCallback(() => setSendOpen(true), []),
  );
  useAreaCreateActionBridge(
    ACTION_SIGN.id,
    React.useCallback(() => {
      if (guardExportableRef.current()) setSignOpen(true);
    }, []),
  );
  useAreaCreateActionBridge(
    ACTION_PAPER.id,
    React.useCallback(() => {
      if (guardExportableRef.current()) setPaperOpen(true);
    }, []),
  );

  const closedExportLines = React.useMemo(
    () => hasClosedExportLines(groups, scope, customerId),
    [groups, scope, customerId],
  );
  const exportBlockers = React.useMemo(
    () => collectTimesheetExportBlockers(groups, scope, customerId),
    [groups, scope, customerId],
  );
  const showOpenLines = showExportBar && !closedExportLines && exportBlockers.length > 0;

  React.useEffect(() => {
    if (!projectFilter || projects.length === 0) return;
    const project = projects.find((row) => row.id === projectFilter);
    if (project?.finance_customer_id) {
      setScope("customer");
      setCustomerId(project.finance_customer_id);
    } else {
      setScope("month");
    }
  }, [projectFilter, projects]);

  React.useEffect(() => {
    if (wantSign && showExportBar && !loading && closedExportLines) setSignOpen(true);
  }, [wantSign, showExportBar, loading, closedExportLines]);

  const exportCustomerId = scope === "customer" ? customerId : null;

  const [liveFingerprint, setLiveFingerprint] = React.useState("");
  React.useEffect(() => {
    if (!showExportBar) {
      setLiveFingerprint("");
      return;
    }
    let cancelled = false;
    void fingerprintCustomerMonth(
      fingerprintLinesForScope(groups, scope, customerId),
    ).then((hex) => {
      if (!cancelled) setLiveFingerprint(hex);
    });
    return () => {
      cancelled = true;
    };
  }, [groups, customerId, scope, showExportBar]);

  const dirty =
    liveFingerprint !== "" && isTimesheetDirty(signedFingerprint, liveFingerprint);

  const loadVersions = React.useCallback(async () => {
    if (!showExportBar) {
      setVersions([]);
      setSignedFingerprint(null);
      setLatestVersion(0);
      return;
    }
    const result = await listTimesheetVersionsAction({
      employeeId,
      scope,
      customerId: exportCustomerId,
      periodYear,
      periodMonth,
    });
    if (!result.ok) {
      setVersions([]);
      setSignedFingerprint(null);
      setLatestVersion(0);
      return;
    }
    setVersions(result.versions);
    setSignedFingerprint(result.latestFingerprint);
    setLatestVersion(result.versions[0]?.version ?? 0);
  }, [exportCustomerId, employeeId, periodMonth, periodYear, scope, showExportBar]);

  React.useEffect(() => {
    void loadVersions();
  }, [loadVersions]);

  const guardExportableRef = React.useRef<() => boolean>(() => false);
  guardExportableRef.current = guardExportable;

  function guardExportable(): boolean {
    if (closedExportLines) return true;
    if (exportBlockers.length === 0) {
      setExportError(t(`${TS}.errors.noLines`));
    } else {
      setExportError(null);
    }
    return false;
  }

  async function handleDownloadPdf() {
    setExportError(null);
    if (!guardExportable()) return;
    setPdfLoading(true);
    try {
      const result = await downloadTimesheetPdfAction({
        employeeId,
        scope,
        customerId: exportCustomerId,
        periodYear,
        periodMonth,
        timeZone: browserTimeZone(),
      });
      if (!result.ok) {
        if (result.code === "NO_LINES") {
          if (exportBlockers.length === 0) setExportError(t(`${TS}.errors.noLines`));
        } else if (result.code === "NO_CUSTOMER") {
          setExportError(t(`${TS}.errors.noCustomer`));
        } else {
          setExportError(t(`${TS}.errors.pdfFailed`));
        }
        return;
      }
      const binary = atob(result.base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.filename;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportError(t(`${TS}.errors.pdfFailed`));
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleOpenVersionPdf(timesheetId: string) {
    const result = await getTimesheetPdfUrl(timesheetId);
    if (!result.ok) {
      setExportError(t(`${TS}.errors.pdfFailed`));
      return;
    }
    window.open(result.url, "_blank", "noopener,noreferrer");
  }

  /**
   * Handy: je Kalenderwoche eine Überschrift mit Summe, darunter je Eintrag eine Zeile
   * (Tag · Von–Bis · Pause · Stunden). Zeile antippen = bearbeiten.
   */
  function renderMobileList() {
    if (filteredGroups.length === 0) {
      return <p className="py-6 text-center text-sm text-muted-foreground">{t(`${TS}.emptyMonth`)}</p>;
    }
    return (
      <div className="-mx-1 space-y-4" data-timesheet-mobile-list>
        {monthWeeks.map((week) => (
          <section
            key={week.key}
            className="overflow-hidden rounded-[6px] border border-[var(--shell-border-subtle)]"
            data-timesheet-week
          >
            <header className="flex items-baseline justify-between gap-3 bg-muted px-3 py-2">
              <h4 className="m-0 text-sm font-semibold">
                {t(`${TS}.weekLabel`, { week: String(week.isoWeek) })}
                <span className="ml-2 text-xs font-normal text-muted-foreground tabular-nums">
                  {formatWeekRange(week.from, week.to)}
                </span>
              </h4>
              <span className="text-sm font-semibold tabular-nums" data-timesheet-week-total>
                {t(`${TS}.hoursUnit`, { hours: week.hours.toLocaleString(locale, { maximumFractionDigits: 2 }) })}
              </span>
            </header>
            <ul className="m-0 list-none divide-y divide-[var(--shell-border-subtle)] p-0">
              {week.days.flatMap((day) =>
                day.customers.flatMap((customer) => {
                  const customerName = customer.isInternal ? t(`${TS}.internalCustomer`) : customer.customerName;
                  return customer.projects.flatMap((project) =>
                    project.lines.map((line) => (
                      <li key={line.id} className="flex items-stretch" data-timesheet-mobile-line>
                        <button
                          type="button"
                          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left active:bg-[var(--shell-muted-bg)]"
                          onClick={() => openEditDialog(day.workDate, line)}
                          disabled={line.running}
                          aria-label={`${t("common.edit")}: ${formatCompactDay(day.workDate, locale)}`}
                        >
                          <span className="w-[4.5rem] shrink-0 text-sm font-medium tabular-nums">
                            {formatCompactDay(day.workDate, locale)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm tabular-nums">{mobileLineTimes(line)}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {line.projectLabel || customerName || t("selfService.punch.internal")}
                            </span>
                            {line.note ? (
                              <span className="block truncate text-xs text-muted-foreground">{line.note}</span>
                            ) : null}
                          </span>
                          <span className="shrink-0 text-sm font-semibold tabular-nums">
                            {line.running
                              ? t(`${TS}.running`)
                              : t(`${TS}.hoursUnit`, {
                                  hours: line.netHours.toLocaleString(locale, { maximumFractionDigits: 2 }),
                                })}
                          </span>
                        </button>
                        {!line.running ? (
                          <Button
                            type="button"
                            variant="ghost"
                            className="h-auto min-h-14 w-11 shrink-0 rounded-none text-destructive"
                            aria-label={t("common.delete")}
                            onClick={() => setDeleteTarget(line)}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        ) : null}
                      </li>
                    )),
                  );
                }),
              )}
            </ul>
          </section>
        ))}
        <div
          className="flex items-baseline justify-between gap-3 rounded-[6px] border border-[var(--shell-border-subtle)] bg-muted px-3 py-2.5"
          data-timesheet-month-total
        >
          <span className="text-sm font-semibold">{t(`${TS}.monthTotal`, { month: monthLabel })}</span>
          <span className="text-sm font-semibold tabular-nums">
            {t(`${TS}.hoursUnit`, { hours: monthHours.toLocaleString(locale, { maximumFractionDigits: 2 }) })}
          </span>
        </div>
      </div>
    );
  }

  /** „06:00–17:15 · 45′ Pause“ */
  function mobileLineTimes(line: TimesheetLine): string {
    const range = `${hhmm(line.startedAt)}–${line.running ? "…" : hhmm(line.endedAt)}`;
    if (line.running || !line.breakMinutes) return range;
    return `${range} · ${t(`${TS}.breakShortValue`, { minutes: line.breakMinutes })}`;
  }

  function mobileLineSummary(line: TimesheetLine): string {
    const range = `${hhmm(line.startedAt)} – ${line.running ? t(`${TS}.running`) : hhmm(line.endedAt)}`;
    if (line.running) return range;
    const hours = t(`${TS}.hoursUnit`, {
      hours: line.netHours.toLocaleString(locale, { maximumFractionDigits: 2 }),
    });
    return `${range} · ${t(`${TS}.breakShortValue`, { minutes: line.breakMinutes })} · ${hours}`;
  }

  function lineActions(workDate: string, line: TimesheetLine): ListTableRowAction[] {
    const actions: ListTableRowAction[] = [
      { id: "edit-line", label: t("common.edit"), onSelect: () => openEditDialog(workDate, line) },
    ];
    if (!line.running) {
      actions.push({
        id: "delete-line",
        label: t("common.delete"),
        variant: "destructive",
        separatorBefore: true,
        onSelect: () => setDeleteTarget(line),
      });
    }
    return actions;
  }

  /**
   * Eine Zeile je Eintrag. Das Datum steht links in derselben Zeile; hat ein Tag mehrere
   * Einträge, steht es nur in der ersten, die weiteren lassen die Zelle leer.
   */
  function renderLine(
    workDate: string,
    customerName: string,
    line: TimesheetLine,
    showDate: boolean,
  ) {
    return (
      // Rechtsklick: Bearbeiten (alle Zeilen; gestempelte mit gesperrten Zeiten) und Löschen (manuelle).
      <AppTableContextRow key={line.id} contextMenuActions={lineActions(workDate, line)}>
        <AppTableCell
          className={cn(LIST_TABLE_CELL_CLASS, "whitespace-nowrap font-medium tabular-nums")}
          data-timesheet-day={showDate ? workDate : undefined}
        >
          {showDate ? formatCompactDay(workDate, locale) : null}
        </AppTableCell>
        <AppTableCell className={LIST_TABLE_CELL_CLASS}>{customerName}</AppTableCell>
        <AppTableCell className={LIST_TABLE_CELL_CLASS}>
          {line.projectLabel || t("selfService.punch.internal")}
        </AppTableCell>
        <AppTableCell className={cn(LIST_TABLE_CELL_MUTED_CLASS, "tabular-nums")}>
          {hhmm(line.startedAt)}
        </AppTableCell>
        <AppTableCell className={cn(LIST_TABLE_CELL_MUTED_CLASS, "tabular-nums")}>
          {line.running ? t(`${TS}.running`) : hhmm(line.endedAt)}
        </AppTableCell>
        <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "tabular-nums")}>
          {line.breakMinutes}
        </AppTableCell>
        <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "tabular-nums")}>
          {line.running ? "—" : line.netHours.toFixed(2)}
        </AppTableCell>
        <AppTableCell className={LIST_TABLE_CELL_MUTED_CLASS} title={line.note ?? undefined}>
          {line.note || "—"}
        </AppTableCell>
        <AppTableCell className={LIST_TABLE_CELL_CLASS}>
          {line.running ? (
            <span className="ui-status ui-status--warn">
              {t(`${TS}.running`)}
            </span>
          ) : (
            "—"
          )}
        </AppTableCell>
        <AppTableCell className={LIST_TABLE_CELL_CLASS}>
          {!line.running ? (
            <div className="flex flex-nowrap items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={t("common.edit")}
                onClick={() => openEditDialog(workDate, line)}
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="text-destructive"
                aria-label={t("common.delete")}
                onClick={() => setDeleteTarget(line)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ) : (
            "—"
          )}
        </AppTableCell>
      </AppTableContextRow>
    );
  }

  return (
    <div className="space-y-6">
      <div className="ui-section p-5">
        <div className={cn("mb-4 flex flex-wrap items-center justify-between gap-3", isMobile && "hidden")}>
          <h2 className="font-medium">{t(`${TS}.monthListTitle`)}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={openCreateDialog}>
              {t(`${TS}.addRow`)}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setSendOpen(true)}>
              <Mail className="size-4" aria-hidden />
              {t(`${TS}.send.menu`)}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setMySignatureOpen(true)}>
              {t(`${TS}.mySignature.title`)}
            </Button>
            {showExportBar ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  disabled={pdfLoading}
                  aria-label={pdfLoading ? t("common.saving") : t(`${TS}.exportPdf`)}
                  onClick={() => void handleDownloadPdf()}
                >
                  {pdfLoading ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <FileDown className="size-4" aria-hidden />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="default"
                  size="icon-sm"
                  aria-label={t(`${TS}.sign`)}
                  onClick={() => {
                    if (!guardExportable()) return;
                    setSignOpen(true);
                  }}
                >
                  <PenLine className="size-4" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (!guardExportable()) return;
                    setPaperOpen(true);
                  }}
                >
                  <Upload className="size-4" aria-hidden />
                  {t(`${TS}.uploadPaper`)}
                </Button>
              </>
            ) : null}
          </div>
        </div>

        {isMobile ? (
          // Handy: Monat und ein Filter-Knopf in einer Zeile, damit die Liste Platz hat.
          <div className="mb-3 flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              className="size-10 shrink-0 p-0"
              aria-label={t(`${TS}.prevMonth`)}
              onClick={() => setMonth((m) => shiftIsoMonth(m, -1))}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </Button>
            <div className="min-w-0 flex-1">
              <MonthPicker value={month} onChange={setMonth} className="h-10" />
            </div>
            <Button
              type="button"
              variant="outline"
              className="size-10 shrink-0 p-0"
              aria-label={t(`${TS}.nextMonth`)}
              onClick={() => setMonth((m) => shiftIsoMonth(m, 1))}
            >
              <ChevronRight className="size-4" aria-hidden />
            </Button>
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(
                      "relative size-10 shrink-0 p-0",
                      filtersActive && "border-primary/50 bg-primary/5",
                    )}
                    aria-label={t("common.filter")}
                  />
                }
              >
                <SlidersHorizontal className="size-4" aria-hidden />
                {filtersActive ? (
                  <span
                    className="absolute -right-1 -top-1 size-2.5 rounded-full bg-primary"
                    aria-hidden
                  />
                ) : null}
              </PopoverTrigger>
              <PopoverContent
                className="w-80 max-w-[calc(100vw-2rem)]"
                align="end"
                side="bottom"
                sideOffset={8}
              >
                <div className="grid gap-3">
                  <Field>
                    <FieldLabel htmlFor="timesheet-scope">
                      {t(`${TS}.scopeLabel`)}
                    </FieldLabel>
                    <NativeSelect
                      id="timesheet-scope"
                      value={scope}
                      onChange={(e) =>
                        setScope(e.target.value as TimesheetScope)
                      }
                    >
                      <option value="customer">
                        {t(`${TS}.scopeCustomer`)}
                      </option>
                      <option value="month">{t(`${TS}.scopeMonth`)}</option>
                    </NativeSelect>
                  </Field>
                  {scope === "customer" ? (
                    <Field>
                      <FieldLabel htmlFor="timesheet-customer">
                        {t(`${TS}.customerFilter`)}
                      </FieldLabel>
                      <NativeSelect
                        id="timesheet-customer"
                        value={customerId}
                        onChange={(e) => setCustomerId(e.target.value)}
                      >
                        <option value="">{t(`${TS}.customerAll`)}</option>
                        {customerOptions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </Field>
                  ) : null}
                  {!showExportBar && scope === "customer" ? (
                    <p className="m-0 text-xs text-muted-foreground">
                      {t(`${TS}.signNeedScope`)}
                    </p>
                  ) : null}
                </div>
              </PopoverContent>
            </Popover>
          </div>
        ) : (
        <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field>
            <FieldLabel>{t("selfService.month")}</FieldLabel>
            <MonthPicker value={month} onChange={setMonth} />
          </Field>
          <Field>
            <FieldLabel htmlFor="timesheet-scope">{t(`${TS}.scopeLabel`)}</FieldLabel>
            <NativeSelect
              id="timesheet-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as TimesheetScope)}
            >
              <option value="customer">{t(`${TS}.scopeCustomer`)}</option>
              <option value="month">{t(`${TS}.scopeMonth`)}</option>
            </NativeSelect>
          </Field>
          {scope === "customer" ? (
            <Field>
              <FieldLabel htmlFor="timesheet-customer">{t(`${TS}.customerFilter`)}</FieldLabel>
              <NativeSelect
                id="timesheet-customer"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">{t(`${TS}.customerAll`)}</option>
                {customerOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          ) : null}
        </div>
        )}

        {showExportBar && dirty ? (
          <p className="mb-4 text-xs text-[var(--status-warn-fg)]">
            {t(`${TS}.dirtyHint`, {
              version: latestVersion,
              next: latestVersion + 1,
            })}
          </p>
        ) : null}
        {!isMobile && !showExportBar && scope === "customer" ? (
          <p className="mb-4 text-xs text-muted-foreground">{t(`${TS}.signNeedScope`)}</p>
        ) : null}

        {deleteError ? (
          <div
            className="mb-4 rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]"
            role="alert"
          >
            {deleteError}
          </div>
        ) : null}

        {exportError ? (
          <div
            className="mb-4 rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]"
            role="alert"
          >
            {exportError}
          </div>
        ) : null}

        {showOpenLines ? (
          <div
            className="mb-4 rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]"
            role="alert"
          >
            <p className="font-medium">{t(`${TS}.openLines.title`)}</p>
            <p className="mt-1 text-xs">{t(`${TS}.openLines.hint`)}</p>
            <ul className="mt-3 divide-y divide-[var(--status-bad-border)]/80">
              {exportBlockers.map((blocker) => {
                const customerName = blocker.isInternal
                  ? t(`${TS}.internalCustomer`)
                  : blocker.customerName;
                const range = blocker.line.running
                  ? `${hhmm(blocker.line.startedAt)} – ${t(`${TS}.running`)}`
                  : `${hhmm(blocker.line.startedAt)} – ${hhmm(blocker.line.endedAt)}`;
                const reason =
                  blocker.kind === "running"
                    ? t(`${TS}.openLines.reasonRunning`)
                    : t(`${TS}.openLines.reasonInternal`);
                return (
                  <li
                    key={blocker.line.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate">
                        {formatWorkDate(blocker.workDate, locale)}
                        {" · "}
                        {customerName}
                        {blocker.line.projectLabel ? ` · ${blocker.line.projectLabel}` : ""}
                      </p>
                      <p className="text-xs tabular-nums">
                        {range}
                        {" · "}
                        {reason}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0 border-[var(--status-bad-border)] bg-white text-[var(--status-bad-fg)] hover:bg-[var(--status-bad-bg)] dark:bg-transparent"
                      onClick={() => openEditDialog(blocker.workDate, blocker.line)}
                    >
                      <Pencil className="size-4" aria-hidden />
                      {t("common.edit")}
                    </Button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <FinanceStatusConfirmDialog
          open={deleteTarget !== null}
          busy={deleting}
          title={t(`${TS}.deleteLineTitle`)}
          description={
            deleteTarget
              ? t(`${TS}.deleteLineDescription`, {
                  date: new Date(deleteTarget.startedAt).toLocaleDateString(locale, {
                  weekday: "short",
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                }),
                  range: mobileLineSummary(deleteTarget),
                })
              : ""
          }
          confirmLabel={t("common.delete")}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            const line = deleteTarget;
            if (!line) return;
            setDeleting(true);
            void deleteLine(line).finally(() => {
              setDeleting(false);
              setDeleteTarget(null);
            });
          }}
        />
        <ManualTimeEntryDialog
          state={dialogState}
          onClose={() => setDialogState(null)}
          employeeId={employeeId}
          segments={segments}
          projects={projects}
          onSaved={() => void loadMonth()}
        />

        <MySignatureDialog open={mySignatureOpen} onOpenChange={setMySignatureOpen} employeeId={employeeId} />
        <TimesheetSendDialog
          open={sendOpen}
          onOpenChange={setSendOpen}
          monthLabel={monthLabel}
          target={{
            employeeId,
            scope: showExportBar ? scope : "month",
            customerId: showExportBar ? exportCustomerId : null,
            periodYear,
            periodMonth,
          }}
        />
        <TimesheetSignDialog
          open={signOpen}
          onClose={() => setSignOpen(false)}
          employeeId={employeeId}
          scope={scope}
          customerId={exportCustomerId}
          periodYear={periodYear}
          periodMonth={periodMonth}
          onSigned={(warning) => {
            if (warning) setExportError(warning);
            void loadVersions();
            void loadMonth();
          }}
        />

        <TimesheetPaperUploadDialog
          open={paperOpen}
          onClose={() => setPaperOpen(false)}
          employeeId={employeeId}
          scope={scope}
          customerId={exportCustomerId}
          periodYear={periodYear}
          periodMonth={periodMonth}
          onUploaded={(warning) => {
            if (warning) setExportError(warning);
            void loadVersions();
            void loadMonth();
          }}
        />

        {loading ? (
          <GroupedListSkeleton groups={3} itemsPerGroup={2} />
        ) : loadError ? (
          <p className="text-sm text-muted-foreground">{loadError}</p>
        ) : isMobile ? (
          renderMobileList()
        ) : (
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("common.date")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${TS}.customerFilter`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.project")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.startTime")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.endTime")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.breakMinutes")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.hours")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${TS}.manualEntry.note`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("common.status")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.action")}</AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {filteredGroups.length === 0 ? (
                <AppTableEmptyRow colSpan={TABLE_COL_SPAN}>{t(`${TS}.emptyMonth`)}</AppTableEmptyRow>
              ) : (
                [...monthWeeks.flatMap((week) => [
                  <TableRow key={week.key} data-timesheet-week>
                    <AppTableCell colSpan={TABLE_COL_SPAN} className="bg-muted text-sm font-semibold">
                      <span className="flex items-baseline justify-between gap-3">
                        <span>
                          {t(`${TS}.weekLabel`, { week: String(week.isoWeek) })}
                          <span className="ml-2 text-xs font-normal text-muted-foreground tabular-nums">
                            {formatWeekRange(week.from, week.to)}
                          </span>
                        </span>
                        <span className="tabular-nums" data-timesheet-week-total>
                          {t(`${TS}.hoursUnit`, {
                            hours: week.hours.toLocaleString(locale, { maximumFractionDigits: 2 }),
                          })}
                        </span>
                      </span>
                    </AppTableCell>
                  </TableRow>,
                  ...week.days.map((day) => {
                    const dayLines = day.customers.flatMap((customer) => {
                      const customerName = customer.isInternal
                        ? t(`${TS}.internalCustomer`)
                        : customer.customerName;
                      return customer.projects.flatMap((project) =>
                        project.lines.map((line) => ({ customerName, line })),
                      );
                    });
                    return (
                      <React.Fragment key={day.workDate}>
                        {dayLines.map(({ customerName, line }, index) =>
                          renderLine(day.workDate, customerName, line, index === 0),
                        )}
                      </React.Fragment>
                    );
                  }),
                ]),
                  <TableRow key="month-total" data-timesheet-month-total>
                    <AppTableCell colSpan={TABLE_COL_SPAN} className="bg-muted text-sm font-semibold">
                      <span className="flex items-baseline justify-between gap-3">
                        <span>{t(`${TS}.monthTotal`, { month: monthLabel })}</span>
                        <span className="tabular-nums">
                          {t(`${TS}.hoursUnit`, {
                            hours: monthHours.toLocaleString(locale, { maximumFractionDigits: 2 }),
                          })}
                        </span>
                      </span>
                    </AppTableCell>
                  </TableRow>,
                ]
              )}
            </TableBody>
          </AppTable>
        )}

        {showExportBar ? (
          <div className="mt-4 space-y-2 border-t border-[var(--shell-border-subtle)] pt-4">
            <h3 className="mb-2 font-medium">{t(`${TS}.versionsTitle`)}</h3>
            <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
              <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
                <TableRow>
                  <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${TS}.versionsTitle`)}</AppTableHead>
                  <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${TS}.methodLabel`)}</AppTableHead>
                  <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("common.date")}</AppTableHead>
                </TableRow>
              </AppTableHeader>
              <TableBody>
                {versions.length === 0 ? (
                  <AppTableEmptyRow colSpan={3}>{t(`${TS}.noVersions`)}</AppTableEmptyRow>
                ) : (
                  versions.map((version) => (
                    <TableRow key={version.id}>
                      <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                        <button
                          type="button"
                          className="ui-link"
                          onClick={() => void handleOpenVersionPdf(version.id)}
                        >
                          {t(`${TS}.versionLabel`, { version: version.version })}
                        </button>
                      </AppTableCell>
                      <AppTableCell className={LIST_TABLE_CELL_MUTED_CLASS}>
                        {version.signing_method === "paper"
                          ? t(`${TS}.methodPaper`)
                          : t(`${TS}.methodDigital`)}
                      </AppTableCell>
                      <AppTableCell className={LIST_TABLE_CELL_MUTED_CLASS}>
                        {fmt.dateTime(version.created_at)}
                      </AppTableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </AppTable>
          </div>
        ) : null}
      </div>
    </div>
  );
}
