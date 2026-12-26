"use client";
import "react-big-schedule/dist/css/style.css";
import "./planning-scheduler.css";
import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { ConfigProvider, Col, theme as antdTheme } from "antd";
import deDE from "antd/locale/de_DE";
import dayjsDeLocale from "dayjs/locale/de";
import dayjs from "dayjs";
import { useTheme } from "next-themes";
import { appToast } from "@/lib/ui/app-toast";
import { Scheduler, SchedulerData, ViewType, type View } from "react-big-schedule";
import type { Resource, SchedulerDataBehaviors } from "react-big-schedule";
import { useT } from "@/i18n/useT";
import { formatWorkLineLabel } from "@/lib/projects/project-work-lines";
import { PLANNING_VALIDATION_CODES } from "@/lib/planning/planning-action-validation";
import { isPlanningProjectUuid } from "./planning-calendar-selection";
import { resolvePlanningTypePalette } from "@/lib/planning/planning-type-palette";
import { buildPlanningEntryContextActions } from "@/lib/planning/use-planning-entry-context-actions";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";
import EntryDialog, { type OpenState } from "./EntryDialog";
import { upsertPlanningEntrySystem, updatePlanningEntryDates, deletePlanningEntry } from "./actions";
import {
 buildEvents,
 buildResources,
 formatEstimatedHours,
 isoDatePart,
 paramFromViewType,
 sumEventEstimatedHours,
 viewTypeFromParam,
 type PlanningSchedulerEvent,
 type PlanningViewParam,
} from "./planning-scheduler-adapters";
import { PlanningSchedulerViewSelect } from "./PlanningSchedulerViewSelect";
import type {
 CalendarEntry,
 CalendarPerson,
 CostCenterRow,
 PlanningWorkLine,
 ProjectRow,
 SystemTypeCatalogRow,
} from "./planning-scheduler-types";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { cn } from "@/lib/utils";
import {
  DEFAULT_ROW_MIN_HEIGHT,
  measureSingleRowViewportHeightPx,
  PLANNING_WEEK_RESOURCE_TABLE_WIDTH_PX,
  resolveSingleRowMinHeight,
} from "./planning-scheduler-layout";
import { useAreaCreateActionBridge } from "@/components/shell/AreaCreateContext";

function personInitials(name: string): string {
 const parts = name.trim().split(/\s+/).filter(Boolean);
 if (parts.length === 0) return "?";
 if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
 return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export type PlanningSchedulerClientProps = {
 locale: string;
 selectedProjectId: string;
 initialView: string; // day | week | month | quarter | year
 initialDate: string; // YYYY-MM-DD
 people: CalendarPerson[];
 entries: CalendarEntry[];
 systemTypes: SystemTypeCatalogRow[];
 projects: ProjectRow[];
 workLines?: PlanningWorkLine[];
 costCenters: CostCenterRow[];
 /** Standard-Kostenstelle ("Allgemein") für Einträge ohne Projekt (z. B. Abwesenheit). */
 defaultCostCenterId?: string | null;
 showDepartment?: boolean;
 showCompany?: boolean;
 showPosition?: boolean;
 /** Mitarbeiternamen als Link zur Personen-Detailansicht rendern (im Gesamtkalender true, in der Detailansicht false). */
 enablePersonLinks?: boolean;
 /** Im Projekt-Workspace: keine eigene Kartenkante, bündig zum äußeren Panel. */
 embedded?: boolean;
};

const PERSON_ROUTE_BASE = "/dashboard/planning/calendar/person";

function buildConfig(t: (k: string) => string) {
 return {
    schedulerWidth: "100%" as const,
    weekResourceTableWidth: PLANNING_WEEK_RESOURCE_TABLE_WIDTH_PX,
    nonWorkingTimeHeadColor: "var(--planning-weekend-fg)",
    nonWorkingTimeHeadBgColor: "var(--planning-weekend-bg)",
    nonWorkingTimeBodyBgColor: "var(--planning-weekend-bg)",
    headerBorderColor: "var(--planning-grid-line)",
    responsiveByParent: true,
 crossResourceMove: false,
 // Mehrfacheinträge pro Tag erlaubt (z. B. Baustelle + Schulung) → keine Konfliktsperre beim Verschieben/Anlegen.
 checkConflict: false,
 creatable: true,
 movable: true,
 startResizable: true,
 endResizable: true,
 dragAndDropEnabled: true,
 eventItemPopoverEnabled: true,
 schedulerContentHeight: 600,
 // Gleiche Zeilenhöhe wie der alte Split-Kalender (48px) — hält Ressourcen- und Tages-Spalten synchron.
 // Wird in der Einzelperson-Ansicht dynamisch auf die volle Content-Höhe angehoben (siehe rowMinHeight-Effekt).
 nonAgendaSlotMinHeight: DEFAULT_ROW_MIN_HEIGHT,
 eventItemLineHeight: 22,
 eventItemHeight: 22,
 // Geschätzte Gesamtstunden je Tages-Zelle (siehe getSummaryFunc).
 summaryColor: "var(--shell-text-secondary)",
 resourceName: t("calendar.scheduler.resourceName"),
 views: [],
 };
}

function planningOpenState(
 partial: Omit<OpenState, "note" | "costCenterId" | "plannedHours" | "projectWorkLineId"> & Partial<OpenState>,
): OpenState {
 return {
  note: "",
  costCenterId: null,
  plannedHours: "",
  projectWorkLineId: null,
  ...partial,
 };
}

export default function PlanningSchedulerClient(props: PlanningSchedulerClientProps) {
 const t = useT();
 const router = useRouter();
 const pathname = usePathname();
 const searchParams = useSearchParams();
 const { resolvedTheme } = useTheme();
 const isDark = resolvedTheme === "dark";
 const [isPending, startTransition] = useTransition();
 const [, forceUpdate] = useReducer((x: number) => x + 1, 0);
 const [dialog, setDialog] = useState<OpenState | null>(null);
 const parentRef = useRef<HTMLDivElement>(null);

 const systemTypesById = useMemo(() => {
 const m = new Map<string, SystemTypeCatalogRow>();
 for (const s of props.systemTypes) m.set(s.system_type_id, s);
 return m;
 }, [props.systemTypes]);
 const projectsById = useMemo(() => {
 const m = new Map<string, ProjectRow>();
 for (const p of props.projects) m.set(p.id, p);
 return m;
 }, [props.projects]);
 const peopleById = useMemo(() => {
 const m = new Map<string, CalendarPerson>();
 for (const p of props.people) m.set(p.row_id, p);
 return m;
 }, [props.people]);
 const workLines = props.workLines ?? [];
 const scopedProjectId = isPlanningProjectUuid(props.selectedProjectId) ? props.selectedProjectId : null;

 const resources = useMemo<Resource[]>(() => buildResources(props.people), [props.people]);
 const events = useMemo<PlanningSchedulerEvent[]>(
 () => buildEvents(props.entries, systemTypesById, projectsById),
 [props.entries, systemTypesById, projectsById]
 );

 // Einzelperson-Ansicht ("Meine Planung"/Detailkalender): die einzige Zeile soll die volle
 // Kalenderhöhe nutzen, damit man im Detail komfortabler planen kann.
 const fillSingleRow = resources.length === 1;
 const [rowMinHeight, setRowMinHeight] = useState(DEFAULT_ROW_MIN_HEIGHT);

 const defaultSystemCode = useMemo(() => {
 const enabled = props.systemTypes.filter((s) => s.is_enabled !== false);
 const fav = enabled.find((s) => s.is_favorite);
 return (fav ?? enabled[0])?.code ?? "VACATION";
 }, [props.systemTypes]);

 const initialViewType = viewTypeFromParam(props.initialView);

 const decimalSeparator = props.locale.toLowerCase().startsWith("en") ? "." : ",";
 const summaryBehaviors = useMemo(
 () => ({
 getSummaryFunc: (
 _sd: SchedulerData<PlanningSchedulerEvent>,
 headerEvents: PlanningSchedulerEvent[]
 ) => {
 const text = formatEstimatedHours(sumEventEstimatedHours(headerEvents ?? []), decimalSeparator);
 return { text, color: undefined as string | undefined, fontSize: "11px" };
 },
 }),
 [decimalSeparator]
 );

 const schedulerRef = useRef<SchedulerData<PlanningSchedulerEvent> | null>(null);
 if (schedulerRef.current === null) {
 const sd = new SchedulerData<PlanningSchedulerEvent>(
 props.initialDate,
 initialViewType,
 false,
 false,
 buildConfig(t),
 summaryBehaviors as unknown as SchedulerDataBehaviors<PlanningSchedulerEvent>
 );
 if (props.locale.toLowerCase().startsWith("de")) {
 sd.setSchedulerLocale(dayjsDeLocale as unknown as Parameters<typeof sd.setSchedulerLocale>[0]);
 }
 sd.setResources(resources);
 sd.setEvents(events);
 schedulerRef.current = sd;
 }
 const schedulerData = schedulerRef.current;

 // View/Datum aus URL anwenden (setViewType/setDate leeren Events → danach neu setzen).
 useEffect(() => {
 const sd = schedulerRef.current;
 if (!sd) return;
 sd.setViewType(initialViewType, false, false);
 sd.setDate(props.initialDate);
 sd.setResources(resources);
 sd.setEvents(events);
 forceUpdate();
 }, [props.initialView, props.initialDate, initialViewType, resources, events]);


 // Einzelperson-Ansicht: verfügbare Content-Höhe messen, damit die einzige Zeile sie voll ausfüllt.
 // Die Library streckt `.scheduler-bg` absolut auf den Viewport (responsiveByParent).
 // `.scheduler-content` folgt nur der Event-Zeile — dort zu messen lockt die Höhe auf den
 // Floor von resolveSingleRowMinHeight (160px), weil Parent-Fallback dann nie greift.
 useEffect(() => {
 if (!fillSingleRow) {
 setRowMinHeight(DEFAULT_ROW_MIN_HEIGHT);
 return;
 }
 const parent = parentRef.current;
 if (!parent) return;
 let raf = 0;
 const ro = new ResizeObserver(() => {
 cancelAnimationFrame(raf);
 raf = requestAnimationFrame(measure);
 });
 function measure() {
 const p = parentRef.current;
 if (!p) return;
 const bgEl = p.querySelector<HTMLElement>(".scheduler-bg");
 if (bgEl) ro.observe(bgEl);
 const headerEl = p.querySelector<HTMLElement>(".resource-table thead");
 const headerH = headerEl ? Math.round(headerEl.getBoundingClientRect().height) : 0;
 const h = measureSingleRowViewportHeightPx({
 parentClientHeight: p.clientHeight,
 headerHeightPx: headerH,
 schedulerBgClientHeight: bgEl?.clientHeight ?? 0,
 schedulerContentClientHeight: p.querySelector<HTMLElement>(".scheduler-content")?.clientHeight ?? 0,
 });
 if (h > 0) setRowMinHeight(resolveSingleRowMinHeight(h));
 }
 ro.observe(parent);
 raf = requestAnimationFrame(measure);
 const t1 = setTimeout(measure, 60);
 const t2 = setTimeout(measure, 250);
 return () => {
 cancelAnimationFrame(raf);
 ro.disconnect();
 clearTimeout(t1);
 clearTimeout(t2);
 };
 }, [fillSingleRow, props.initialView, resources]);

 // Daten (Events/Ressourcen) aktualisieren, wenn Server-Props sich ändern.
 // Setzt zugleich die (ggf. dynamische) Zeilen-Mindesthöhe, bevor die Render-Daten neu erzeugt werden.
 useEffect(() => {
 const sd = schedulerRef.current;
 if (!sd) return;
 sd.config.nonAgendaSlotMinHeight = rowMinHeight;
 sd.setResources(resources);
 sd.setEvents(events);
 forceUpdate();
 }, [resources, events, rowMinHeight]);

 const navigate = useCallback(
 (next: { view?: string; date?: string }) => {
 const sp = new URLSearchParams(Array.from(searchParams.entries()));
 if (next.view) sp.set("view", next.view);
 if (next.date) sp.set("calDate", next.date);
 router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
 },
 [router, pathname, searchParams]
 );

 const stepDate = useCallback(
 (direction: 1 | -1): string => {
 const base = dayjs(props.initialDate);
 switch (initialViewType) {
 case ViewType.Day:
 return base.add(direction, "day").format("YYYY-MM-DD");
 case ViewType.Month:
 return base.add(direction, "month").format("YYYY-MM-DD");
 case ViewType.Quarter:
 return base.add(direction * 3, "month").format("YYYY-MM-DD");
 case ViewType.Year:
 return base.add(direction, "year").format("YYYY-MM-DD");
 case ViewType.Week:
 default:
 return base.add(direction * 7, "day").format("YYYY-MM-DD");
 }
 },
 [props.initialDate, initialViewType]
 );

 const prevClick = useCallback(() => navigate({ date: stepDate(-1) }), [navigate, stepDate]);
 const nextClick = useCallback(() => navigate({ date: stepDate(1) }), [navigate, stepDate]);
 const onSelectDate = useCallback(
 (_sd: SchedulerData<PlanningSchedulerEvent>, date: string) => navigate({ date: isoDatePart(date) }),
 [navigate]
 );
 const onViewChange = useCallback(
 (_sd: SchedulerData<PlanningSchedulerEvent>, view: View) => navigate({ view: paramFromViewType(view.viewType) }),
 [navigate]
 );

  const goToday = useCallback(() => {
    const today = dayjs().format("YYYY-MM-DD");
    const sd = schedulerRef.current;
    if (sd) {
      sd.setDate(today);
      sd.setViewType(ViewType.Day);
      sd.setResources(resources);
      sd.setEvents(events);
      forceUpdate();
    }
    navigate({ date: today, view: "day" });
  }, [navigate, resources, events]);

 const leftCustomHeader = useMemo(
 () => (
 <Col flex="none">
 <div className="planning-scheduler-toolbar-start">
 <button type="button" className="planning-scheduler-today-btn" onClick={goToday}>
 {t("calendar.controls.today")}
 </button>
 <PlanningSchedulerViewSelect
  value={paramFromViewType(initialViewType)}
  onValueChange={(view: PlanningViewParam) => navigate({ view })}
  getLabel={(view) => t(`calendar.scheduler.views.${view}`)}
  ariaLabel={t("calendar.scheduler.viewSelect")}
 />
 </div>
 </Col>
 ),
 [goToday, t, initialViewType, navigate]
 );

 const eventItemClick = useCallback(
 (_sd: SchedulerData<PlanningSchedulerEvent>, event: PlanningSchedulerEvent) => {
 setDialog(planningOpenState({
 id: String(event.id),
 employeeId: String(event.resourceId),
 employeeLabel: peopleById.get(String(event.resourceId))?.display_name ?? String(event.resourceId),
 startDate: event.startDate,
 endDate: event.endDate,
 systemCode: event.systemCode || defaultSystemCode,
 projectId: event.projectId,
 projectWorkLineId: event.projectWorkLineId,
 note: event.note ?? "",
 costCenterId: event.costCenterId,
 plannedHours: event.plannedHours != null ? String(event.plannedHours) : "",
 }));
 },
 [peopleById, defaultSystemCode]
 );

 const newEvent = useCallback(
 (
 _sd: SchedulerData<PlanningSchedulerEvent>,
 slotId: string,
 _slotName: string,
 start: string,
 end: string
 ) => {
 setDialog(planningOpenState({
 id: null,
 employeeId: String(slotId),
 employeeLabel: peopleById.get(String(slotId))?.display_name ?? String(slotId),
 startDate: isoDatePart(start),
 endDate: isoDatePart(end),
 systemCode: defaultSystemCode,
 projectId: scopedProjectId,
 }));
 },
 [peopleById, defaultSystemCode, scopedProjectId]
 );

 useAreaCreateActionBridge("kalender.event", () => {
  const person = props.people[0];
  if (!person) return;
  const today = isoDatePart(new Date().toISOString());
  setDialog(planningOpenState({
   id: null,
   employeeId: person.row_id,
   employeeLabel: person.display_name ?? person.row_id,
   startDate: today,
   endDate: today,
   systemCode: defaultSystemCode,
   projectId: scopedProjectId,
  }));
 });

 const applyDateChange = useCallback(
 (event: PlanningSchedulerEvent, newStartIso: string, newEndIso: string, apply: () => void) => {
 startTransition(async () => {
 try {
 const res = await updatePlanningEntryDates({ id: String(event.id), startDate: newStartIso, endDate: newEndIso });
 if (!res.ok) {
 if (res.validation.code === PLANNING_VALIDATION_CODES.RANGE_OVERLAP) {
 appToast.error(t("calendar.scheduler.overlapError"));
 } else {
 appToast.error(t("calendar.scheduler.rangeInvalid"));
 }
 return;
 }
 apply();
 forceUpdate();
 router.refresh();
 } catch {
 appToast.error(t("calendar.scheduler.saveError"));
 }
 });
 },
 [router, t]
 );

 const moveEvent = useCallback(
 (
 sd: SchedulerData<PlanningSchedulerEvent>,
 event: PlanningSchedulerEvent,
 slotId: string,
 slotName: string,
 start: string,
 end: string
 ) => {
 applyDateChange(event, isoDatePart(start), isoDatePart(end), () => sd.moveEvent(event, slotId, slotName, start, end));
 },
 [applyDateChange]
 );

 const updateEventStart = useCallback(
 (sd: SchedulerData<PlanningSchedulerEvent>, event: PlanningSchedulerEvent, newStart: string) => {
 applyDateChange(event, isoDatePart(newStart), event.endDate, () => sd.updateEventStart(event, newStart));
 },
 [applyDateChange]
 );

 const updateEventEnd = useCallback(
 (sd: SchedulerData<PlanningSchedulerEvent>, event: PlanningSchedulerEvent, newEnd: string) => {
 applyDateChange(event, event.startDate, isoDatePart(newEnd), () => sd.updateEventEnd(event, newEnd));
 },
 [applyDateChange]
 );

 const onDialogSave = useCallback(
 async (args: {
 id: string | null;
 employeeId: string;
 startDate: string;
 endDate: string;
 systemCode: string;
 projectId: string | null;
 projectWorkLineId: string | null;
 note: string | null;
 costCenterId: string | null;
 plannedHours: number | null;
 }) => {
 const res = await upsertPlanningEntrySystem(args);
 if (res.ok) router.refresh();
 return res;
 },
 [router]
 );

 const onDialogDelete = useCallback(
 async (args: { id: string }) => {
 await deletePlanningEntry(args);
 router.refresh();
 },
 [router]
 );

 // Löschen per Kontextmenü (Balken-Rechtsklick): anders als `onDialogDelete` oben (Dialog-Button,
 // vorbestehend und bewusst unverändert) mit Rückfrage und Fehler-Feedback — sonst löscht ein
 // Rechtsklick+Klick lautlos, siehe Review-Befund I1.
 const onMenuDelete = useCallback(
 async (id: string) => {
 if (!window.confirm(t("common.confirmDelete"))) return;
 try {
 await deletePlanningEntry({ id });
 router.refresh();
 } catch {
 appToast.error(t("saveState.feedback.saveFailed"));
 }
 },
 [router, t]
 );

 const onSetEventWorkLine = useCallback(
  (event: PlanningSchedulerEvent, workLineId: string | null) => {
   startTransition(async () => {
    try {
     const res = await upsertPlanningEntrySystem({
      id: String(event.id),
      employeeId: String(event.resourceId),
      startDate: event.startDate,
      endDate: event.endDate,
      systemCode: event.systemCode || defaultSystemCode,
      projectId: event.projectId,
      projectWorkLineId: workLineId,
      note: event.note || null,
      costCenterId: event.costCenterId,
      plannedHours: event.plannedHours,
     });
     if (!res.ok) {
      appToast.error(t("calendar.scheduler.saveError"));
      return;
     }
     router.refresh();
    } catch {
     appToast.error(t("calendar.scheduler.saveError"));
    }
   });
  },
  [defaultSystemCode, router, t]
 );

 const slotItemTemplateResolver = useCallback(
 (
 _sd: SchedulerData<PlanningSchedulerEvent>,
 slot: { slotId: string; slotName: string },
 _slotClickedFunc: unknown,
 width: number,
 clsName: string
 ) => {
 const person = peopleById.get(String(slot.slotId));
 const subParts: string[] = [];
 if (props.showDepartment && person?.department_name) subParts.push(person.department_name);
 if (props.showCompany && person?.company_name) subParts.push(person.company_name);
 if (props.showPosition && person?.job_title) subParts.push(person.job_title);
 const title = subParts.length > 0 ? `${slot.slotName} · ${subParts.join(" · ")}` : slot.slotName;
 const enableLink = props.enablePersonLinks !== false && Boolean(slot.slotId);
 const nameInner = (
 <>
 <span className="planning-scheduler-avatar" aria-hidden>
 {personInitials(slot.slotName)}
 </span>
 <div className="min-w-0 flex-1">
 <span className="block truncate text-sm font-semibold leading-4">{slot.slotName}</span>
 {subParts.length > 0 ? (
 <div className="truncate text-xs leading-4 text-[var(--shell-text-muted)]">{subParts.join(" · ")}</div>
 ) : null}
 </div>
 </>
 );
 return (
 <div
 className={clsName}
 style={{ textAlign: "left", overflow: "hidden", boxSizing: "border-box", width, maxWidth: width, height: "100%", paddingLeft: 10, paddingRight: 10 }}
 title={title}
 >
 {enableLink ? (
 <Link
 href={`${PERSON_ROUTE_BASE}/${encodeURIComponent(String(slot.slotId))}`}
 className={cn(
 "flex h-full min-h-[44px] min-w-0 items-center gap-2.5 no-underline",
 shellInlineLinkClasses(),
 )}
 >
 {nameInner}
 </Link>
 ) : (
 <div className="flex h-full min-w-0 items-center gap-2.5 py-1 text-[var(--shell-text-primary)]">{nameInner}</div>
 )}
 </div>
 );
 },
 [peopleById, props.showDepartment, props.showCompany, props.showPosition, props.enablePersonLinks]
 );

 const eventItemTemplateResolver = useCallback(
 (
 _sd: SchedulerData<PlanningSchedulerEvent>,
 event: PlanningSchedulerEvent,
 bgColor: string,
 isStart: boolean,
 isEnd: boolean,
 mustAddCssClass: string,
 mustBeHeight: number,
 _agendaMaxEventWidth: number
 ) => {
 const palette = resolvePlanningTypePalette(event.systemCode, null);
 const textColor = event.textColor ?? palette.text;
 let roundCls: string;
 if (isStart) {
 roundCls = isEnd ? "round-all" : "round-head";
 } else {
 roundCls = isEnd ? "round-tail" : "round-none";
 }
 return (
 <AppContextMenuSurface
 actions={buildPlanningEntryContextActions({
 // Kein Berechtigungssignal für Bearbeiten/Löschen in dieser Komponente vorhanden
 // (siehe Review-Befund I1) — bewusst weiterhin hart auf true, kein neuer Prop.
 canEdit: true,
 t,
 onEdit: () => eventItemClick(_sd, event),
 onDelete: () => void onMenuDelete(String(event.id)),
 projectId: event.projectId,
 currentWorkLineId: event.projectWorkLineId,
 workLines: workLines
  .filter((line) => line.project_id === event.projectId)
  .slice()
  .sort((a, b) => a.position - b.position)
  .map((line) => ({ id: line.id, label: formatWorkLineLabel(line) })),
 onSetWorkLine: (workLineId) => onSetEventWorkLine(event, workLineId),
 })}
 render={
 <div
 className={`planning-scheduler-event ${roundCls} ${mustAddCssClass}`}
 style={{
 height: mustBeHeight,
 backgroundColor: bgColor,
 color: textColor,
 border: `1px solid ${palette.border}`,
 boxSizing: "border-box",
 }}
 />
 }
 >
 <span className="planning-scheduler-event-label" style={{ lineHeight: `${mustBeHeight}px`, color: textColor }}>
 {event.title}
 </span>
 </AppContextMenuSurface>
 );
 },
 [t, eventItemClick, onMenuDelete, onSetEventWorkLine, workLines]
 );

 const legendTypes = useMemo(
 () => props.systemTypes.filter((s) => s.is_enabled !== false).slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
 [props.systemTypes]
 );

 // Risk 2 (Task 11, Spike): `.scheduler-bg-table td` trägt weder Datum noch Ressourcen-ID als
 // DOM-Attribut (nur `style` für Spaltenbreite/Wochenend-Färbung) — geprüft im Browser via
 // `document.querySelector(".scheduler-bg-table td")?.attributes`. react-big-schedule rendert die
 // Tages-Zellen intern und bindet slotId/Datum nur in eigenen Closures, nicht im DOM — ein
 // generischer Rechtsklick-Handler kann sie also nicht aus dem Klickziel lesen (anders als beim
 // Balken, wo `event` bereits im Resolver vorliegt). Rückfall (laut Spec autorisiert): ein
 // einziger Eintrag „Neuer Eintrag" ohne Datumsvorbelegung.
 //
 // Fix-Runde 1 (Review): die Ressource ist aus dem Klick ebenso wenig ableitbar wie das Datum —
 // anders als das Datum ist das im Dialog aber NICHT korrigierbar (`EntryDialog.tsx` rendert
 // `employeeLabel` als fixe, nicht editierbare Überschrift). Ein geratener Default (z. B. immer
 // die erste Ressourcenzeile) in der mehrzeiligen Gesamtkalender-Ansicht würde also lautlos
 // Einträge auf die falsche Person buchen — ein Datenfehler, kein kosmetisches Problem, und dazu
 // strikt schlechter als die native Klick-Ziehen-Geste des Schedulers, die `newEvent` bereits mit
 // der korrekten Ressource+Datum aufruft. Der Rückfall ist daher auf die Fälle beschränkt, in
 // denen die Ressource eindeutig ist: genau eine Zeile (Einzelperson-Ansicht "Meine Planung").
 // Bei mehreren Ressourcen liefert dieser Hook eine leere Actions-Liste, `AppContextMenuSurface`
 // rendert das Grid dann unverändert ohne Menü (siehe deren `visibleContextMenuActions`-Check).
 const gridContextActions = useMemo<AppContextMenuAction[]>(() => {
 if (resources.length !== 1) return [];
 const fallbackResource = resources[0];
 if (!fallbackResource) return [];
 const scopedLines = scopedProjectId
  ? workLines
     .filter((line) => line.project_id === scopedProjectId)
     .slice()
     .sort((a, b) => a.position - b.position)
  : [];
 return [
 {
 id: "new-entry",
 label: t("contextMenu.calendar.newEntry"),
 onSelect: () =>
 setDialog(planningOpenState({
 id: null,
 employeeId: String(fallbackResource.id),
 employeeLabel: fallbackResource.name,
 startDate: "",
 endDate: "",
 systemCode: defaultSystemCode,
 projectId: scopedProjectId,
 })),
 },
 {
 id: "set-work-line",
 label: t("contextMenu.calendar.setWorkLine"),
 hidden: scopedLines.length === 0,
 children: [
  {
   id: "work-line-none",
   label: t("contextMenu.calendar.noWorkLine"),
   onSelect: () =>
    setDialog(planningOpenState({
     id: null,
     employeeId: String(fallbackResource.id),
     employeeLabel: fallbackResource.name,
     startDate: "",
     endDate: "",
     systemCode: defaultSystemCode,
     projectId: scopedProjectId,
     projectWorkLineId: null,
    })),
  },
  ...scopedLines.map((line) => ({
   id: `work-line-${line.id}`,
   label: formatWorkLineLabel(line),
   onSelect: () =>
    setDialog(planningOpenState({
     id: null,
     employeeId: String(fallbackResource.id),
     employeeLabel: fallbackResource.name,
     startDate: "",
     endDate: "",
     systemCode: defaultSystemCode,
     projectId: scopedProjectId,
     projectWorkLineId: line.id,
    })),
  })),
 ],
 },
 ];
 }, [resources, t, defaultSystemCode, scopedProjectId, workLines]);

 const schedulerAntTheme = useMemo(
 () => ({
 algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
 token: {
 colorPrimary: isDark ? "#38bdf8" : "#0ea5e9",
 borderRadius: 8,
 fontSize: 13,
 },
 components: {
 Radio: {
 buttonSolidCheckedBg: isDark ? "color-mix(in srgb, #38bdf8 22%, #1f2937)" : "color-mix(in srgb, #0ea5e9 14%, #ffffff)",
 buttonSolidCheckedColor: isDark ? "#f9fafb" : "#0f172a",
 buttonSolidCheckedHoverBg: isDark ? "color-mix(in srgb, #38bdf8 28%, #1f2937)" : "color-mix(in srgb, #0ea5e9 20%, #ffffff)",
 },
 },
 }),
 [isDark]
 );

 return (
 <div className="flex min-h-0 min-w-0 flex-1 flex-col">
 <ConfigProvider
 locale={props.locale.toLowerCase().startsWith("de") ? deDE : undefined}
 theme={schedulerAntTheme}
 >
 <DndProvider backend={HTML5Backend}>
 <div
 className={cn(
 "planning-scheduler-shell flex min-h-0 flex-1 flex-col overflow-hidden p-0",
 props.embedded
 ? "border-0 bg-transparent shadow-none"
 : "ui-section",
 )}
 >
 {/* Feste Elternhöhe nötig: react-big-schedule misst bei responsiveByParent parentEl.clientHeight.
 Flex-1 im Viewport-Frame liefert die Höhe; ohne sie entsteht eine Rückkopplung (Höhe → 0). */}
 <AppContextMenuSurface
 actions={gridContextActions}
 render={
 <div
 className={cn(
 "planning-scheduler min-h-0 min-w-0 flex-1 overflow-x-auto overscroll-x-contain",
 props.embedded && "-mx-4",
 )}
 ref={parentRef}
 style={{ width: "100%" }}
 data-planning-scheduler-scroll=""
 {...(fillSingleRow ? { "data-planning-single-row": "" } : {})}
 />
 }
 >
 <Scheduler
 schedulerData={schedulerData}
 parentRef={parentRef}
 prevClick={prevClick}
 nextClick={nextClick}
 onSelectDate={onSelectDate}
 onViewChange={onViewChange}
 eventItemClick={eventItemClick}
 newEvent={newEvent}
 moveEvent={moveEvent}
 updateEventStart={updateEventStart}
 updateEventEnd={updateEventEnd}
 leftCustomHeader={leftCustomHeader}
 slotItemTemplateResolver={slotItemTemplateResolver as never}
 eventItemTemplateResolver={eventItemTemplateResolver as never}
 />
 </AppContextMenuSurface>

 {legendTypes.length > 0 ? (
 <div
 className={cn(
 "planning-scheduler-legend shrink-0 border-t border-[var(--shell-border-subtle)]",
 props.embedded ? "px-0 pt-3 pb-0" : "px-4 py-3",
 )}
 >
 <div className="flex flex-wrap items-center gap-2">
 <span className="text-xs font-semibold uppercase tracking-wide text-[var(--shell-text-muted)]">
 {t("calendar.scheduler.legend")}
 </span>
 {legendTypes.map((s) => {
 const palette = resolvePlanningTypePalette(s.code, s.color_hex);
 return (
 <span
 key={s.system_type_id}
 className="ui-status ui-status--neutral"
 >
 <span
 className="inline-block size-2.5 shrink-0 rounded-full border"
 style={{ backgroundColor: palette.bg, borderColor: palette.border }}
 aria-hidden
 />
 {s.label}
 </span>
 );
 })}
 </div>
 </div>
 ) : null}
 </div>
 </DndProvider>

 <EntryDialog
 open={dialog}
 setOpen={setDialog}
 isPending={isPending}
 selectedProjectId={props.selectedProjectId}
 projects={props.projects}
 workLines={workLines}
 costCenters={props.costCenters}
 defaultCostCenterId={props.defaultCostCenterId ?? null}
 systemTypes={props.systemTypes}
 onSave={onDialogSave}
 onDelete={onDialogDelete}
 />
 </ConfigProvider>
 </div>
 );
}
