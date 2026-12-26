"use client";
import * as Select from "@radix-ui/react-select";
import React, { useEffect, useMemo, useState } from "react";
import { useT } from "@/i18n/useT";
import { PLANNING_VALIDATION_CODES, type PlanningUpsertSystemResult } from "@/lib/planning/planning-action-validation";
import { parsePlannedHoursInput } from "@/lib/planning/planning-hours-resolution";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { Input } from "@/components/ui/input";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
  formDialogFooterClass,
  formDialogSingleColumnClass,
  formSheetControlClass,
} from "@/lib/ui/dialog-form-patterns";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { formatWorkLineLabel } from "@/lib/projects/project-work-lines";
import type { PlanningWorkLine } from "./planning-scheduler-types";

export type OpenState = {
 /** null = neuer Block; sonst Bearbeiten eines bestehenden Blocks. */
 id: string | null;
 employeeId: string;
 employeeLabel: string;
 startDate: string; // YYYY-MM-DD
 endDate: string; // YYYY-MM-DD
 systemCode: string;
 projectId: string | null; // null = kein Projekt gespeichert
 projectWorkLineId: string | null;
 note: string;
 costCenterId: string | null;
 /** Empty string = no override (server uses type default / uncovered). */
 plannedHours: string;
};

type ProjectRow = { id: string; code: string; name: string };
type CostCenterRow = { id: string; label: string };
type SystemTypeCatalogRow = {
 system_type_id: string;
 code: string;
 label: string;
 allows_project: boolean;
 sort_order: number;
 is_enabled: boolean;
 is_favorite: boolean;
 default_hours?: number | null;
};

type Props = {
 open: OpenState | null;
 setOpen: React.Dispatch<React.SetStateAction<OpenState | null>>;
 isPending: boolean;
 selectedProjectId: string;
 projects: ProjectRow[];
 workLines?: PlanningWorkLine[];
 costCenters: CostCenterRow[];
 /** Standard-Kostenstelle ("Allgemein") – wird bei Einträgen ohne Projekt vorbelegt. */
 defaultCostCenterId?: string | null;
 systemTypes: SystemTypeCatalogRow[];
 onDelete: (args: { id: string }) => Promise<void>;
 onSave: (args: {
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
 }) => Promise<PlanningUpsertSystemResult>;
};

const V_NONE = "__NONE__";

function typeNeedsProject(code: string) {
 return code === "OFFICE" || code === "HOME_OFFICE" || code === "SITE" || code === "PROJECT";
}

function typeForbidsProject(code: string) {
 return (
 code === "SICK" ||
 code === "VACATION" ||
 code === "TRAINING" ||
 code === "BUSINESS_TRIP" ||
 code === "FLEX" ||
 code === "SERVICE_ASSIGNMENT"
 );
}

export default function EntryDialog(props: Props) {
 const t = useT();
 const [costCenterFieldError, setCostCenterFieldError] = useState<string | null>(null);
 const [rangeError, setRangeError] = useState<string | null>(null);
 const current = props.open;
 const sysByCode = useMemo(() => {
 const m = new Map<string, SystemTypeCatalogRow>();
 for (const s of props.systemTypes || []) m.set(s.code, s);
 return m;
 }, [props.systemTypes]);
 const systemTypesSorted = useMemo(() => {
 const all = [...(props.systemTypes || [])].filter((s) => s.is_enabled !== false);
 all.sort((a, b) => {
 if (a.is_favorite !== b.is_favorite) return a.is_favorite ? -1 : 1;
 if ((a.sort_order ?? 0) !== (b.sort_order ?? 0)) return (a.sort_order ?? 0) - (b.sort_order ?? 0);
 return String(a.label ?? "").localeCompare(String(b.label ?? ""), undefined, { sensitivity: "base" });
 });
 return all;
 }, [props.systemTypes]);
 const { setOpen, selectedProjectId, projects, costCenters, workLines = [] } = props;
 const code = current?.systemCode ? String(current.systemCode) : "";
 const sys = code ? sysByCode.get(code) : null;
 const requiresProject = code ? typeNeedsProject(code) : false;
 const allowsProject = Boolean(sys?.allows_project) || requiresProject;
 const projectAllowed = code ? !typeForbidsProject(code) : true;
 const showProjectSelect = Boolean(current) && projectAllowed && allowsProject;
 const effectiveProjectId = (() => {
 if (!current) return null;
 if (!showProjectSelect) return null;
 const pid = current.projectId && String(current.projectId).trim() !== "" ? String(current.projectId).trim() : null;
 return pid;
 })();
 const showCostCenterSelect = Boolean(current) && !effectiveProjectId;
 const workLinesForProject = useMemo(
  () =>
   effectiveProjectId
    ? workLines
       .filter((line) => line.project_id === effectiveProjectId)
       .slice()
       .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title, undefined, { sensitivity: "base" }))
    : [],
  [effectiveProjectId, workLines],
 );
 const showWorkLineSelect = Boolean(showProjectSelect && effectiveProjectId && workLinesForProject.length > 0);
 const defaultHoursHint =
 sys?.default_hours != null && Number.isFinite(Number(sys.default_hours))
 ? String(sys.default_hours)
 : null;

 useEffect(() => {
 if (!current) return;
 if (!showProjectSelect) return;
 if (current.projectId && String(current.projectId).trim() !== "") return;
 const fallback =
 (selectedProjectId && String(selectedProjectId).trim())
 ? String(selectedProjectId).trim()
 : (projects?.[0]?.id ? String(projects[0].id) : "");
 if (!fallback) return;
 setOpen((o) => (o ? { ...o, projectId: fallback, projectWorkLineId: o.projectId === fallback ? o.projectWorkLineId : null } : o));
 }, [current, showProjectSelect, code, selectedProjectId, projects, setOpen]);

 // Einträge ohne Projekt (z. B. Krank/Urlaub) benötigen eine Kostenstelle. Statt den Nutzer
 // zur Auswahl zu zwingen, wird standardmäßig die allgemeine Kostenstelle ("Allgemein") vorbelegt.
 useEffect(() => {
 if (!current) return;
 if (!showCostCenterSelect) return;
 if (current.costCenterId && String(current.costCenterId).trim() !== "") return;
 const def = props.defaultCostCenterId ? String(props.defaultCostCenterId).trim() : "";
 if (!def) return;
 if (!costCenters.some((c) => c.id === def)) return;
 setCostCenterFieldError(null);
 setOpen((o) => (o ? { ...o, costCenterId: def } : o));
 }, [current, showCostCenterSelect, props.defaultCostCenterId, costCenters, setOpen]);

 useEffect(() => {
 if (!props.open) {
 setCostCenterFieldError(null);
 setRangeError(null);
 }
 }, [props.open]);

 if (!current) return null;
 const projectValue = current.projectId ? current.projectId : V_NONE;
 const workLineValue = current.projectWorkLineId ? current.projectWorkLineId : V_NONE;
 const ccValue = current.costCenterId && String(current.costCenterId).trim() !== "" ? current.costCenterId : V_NONE;
 const title = current.id ? t("calendar.entryDialog.titleEdit") : t("calendar.scheduler.titleNew");
 const selectTriggerClass = cn(
 "flex h-8 min-h-8 w-full items-center justify-between rounded-[5px] border bg-transparent px-2.5 text-sm",
 formSheetControlClass,
 );

 return (
 <CreateSideSheet open onOpenChange={(o) => !o && props.setOpen(null)}>
 <SheetHeader className="shrink-0">
 <SheetTitle>{current.employeeLabel}</SheetTitle>
 <SheetDescription>{title}</SheetDescription>
 </SheetHeader>
 <ModalDialogBody variant="form" inset="sheet">
 <div className={formDialogSingleColumnClass}>
 <div className={formDialogFieldClass}>
 <span className={formDialogFieldLabelClass}>{t("calendar.scheduler.startDate")}</span>
 <DatePicker
 value={current.startDate}
 max={current.endDate || undefined}
 onChange={(v) => {
 setRangeError(null);
 props.setOpen((o) => (o ? { ...o, startDate: v, endDate: o.endDate && o.endDate >= v ? o.endDate : v } : o));
 }}
 disabled={props.isPending}
 aria-label={t("calendar.scheduler.startDate")}
 className={cn(formDialogControlClass, formSheetControlClass)}
 />
 </div>
 <div className={formDialogFieldClass}>
 <span className={formDialogFieldLabelClass}>{t("calendar.scheduler.endDate")}</span>
 <DatePicker
 value={current.endDate}
 min={current.startDate || undefined}
 onChange={(v) => {
 setRangeError(null);
 props.setOpen((o) => (o ? { ...o, endDate: v } : o));
 }}
 disabled={props.isPending}
 aria-label={t("calendar.scheduler.endDate")}
 className={cn(formDialogControlClass, formSheetControlClass)}
 />
 </div>
 <div className={formDialogFieldClass}>
 <span className={formDialogFieldLabelClass}>{t("calendar.type")}</span>
 <Select.Root
 value={current.systemCode}
 onValueChange={(nextCode) => {
 setCostCenterFieldError(null);
 props.setOpen((o) => {
 if (!o) return o;
 return { ...o, systemCode: nextCode, projectId: null, projectWorkLineId: null };
 });
 }}
 disabled={props.isPending}
 >
 <Select.Trigger className={selectTriggerClass}>
 <Select.Value placeholder={t("calendar.entryDialog.typePlaceholder")} />
 <Select.Icon className="ml-2 text-muted-foreground">▾</Select.Icon>
 </Select.Trigger>
 <Select.Portal>
 <Select.Content className="z-[2000] overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] shadow-lg">
 <Select.Viewport className="p-1">
 {systemTypesSorted.map((s) => (
 <Select.Item
 key={s.code}
 value={s.code}
 className="cursor-pointer select-none rounded px-2 py-1 text-sm outline-none data-[highlighted]:bg-[var(--color-neutral-100)]"
 >
 <Select.ItemText>{s.label}</Select.ItemText>
 </Select.Item>
 ))}
 </Select.Viewport>
 </Select.Content>
 </Select.Portal>
 </Select.Root>
 </div>
 {showProjectSelect ? (
 <div className={formDialogFieldClass}>
 <span className={formDialogFieldLabelClass}>{t("calendar.entryDialog.projectLabel")}</span>
 <Select.Root
 value={projectValue}
 onValueChange={(v) => {
 setCostCenterFieldError(null);
 props.setOpen((o) => (o ? { ...o, projectId: v === V_NONE ? null : v, projectWorkLineId: null } : o));
 }}
 disabled={props.isPending}
 >
 <Select.Trigger className={selectTriggerClass}>
 <Select.Value />
 <Select.Icon className="ml-2 text-muted-foreground">▾</Select.Icon>
 </Select.Trigger>
 <Select.Portal>
 <Select.Content className="z-[2000] overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] shadow-lg">
 <Select.Viewport className="p-1">
 {!requiresProject ? (
 <Select.Item
 value={V_NONE}
 className="cursor-pointer select-none rounded px-2 py-1 text-sm outline-none data-[highlighted]:bg-[var(--color-neutral-100)]"
 >
 <Select.ItemText>{t("calendar.entryDialog.noProject")}</Select.ItemText>
 </Select.Item>
 ) : null}
 <div className="my-1 h-px bg-[var(--color-neutral-100)]" />
 {props.projects.map((p) => (
 <Select.Item
 key={p.id}
 value={p.id}
 className="cursor-pointer select-none rounded px-2 py-1 text-sm outline-none data-[highlighted]:bg-[var(--color-neutral-100)]"
 >
 <Select.ItemText>
 {p.code} — {p.name}
 </Select.ItemText>
 </Select.Item>
 ))}
 </Select.Viewport>
 </Select.Content>
 </Select.Portal>
 </Select.Root>
 </div>
 ) : null}
 {showWorkLineSelect ? (
 <div className={formDialogFieldClass}>
 <span className={formDialogFieldLabelClass}>{t("calendar.entryDialog.workLine")}</span>
 <Select.Root
 value={workLineValue}
 onValueChange={(v) => {
 props.setOpen((o) => (o ? { ...o, projectWorkLineId: v === V_NONE ? null : v } : o));
 }}
 disabled={props.isPending}
 >
 <Select.Trigger className={selectTriggerClass}>
 <Select.Value />
 <Select.Icon className="ml-2 text-muted-foreground">▾</Select.Icon>
 </Select.Trigger>
 <Select.Portal>
 <Select.Content className="z-[2000] overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] shadow-lg">
 <Select.Viewport className="p-1">
 <Select.Item
 value={V_NONE}
 className="cursor-pointer select-none rounded px-2 py-1 text-sm outline-none data-[highlighted]:bg-[var(--color-neutral-100)]"
 >
 <Select.ItemText>{t("calendar.entryDialog.noWorkLine")}</Select.ItemText>
 </Select.Item>
 {workLinesForProject.map((line) => (
 <Select.Item
 key={line.id}
 value={line.id}
 className="cursor-pointer select-none rounded px-2 py-1 text-sm outline-none data-[highlighted]:bg-[var(--color-neutral-100)]"
 >
 <Select.ItemText>{formatWorkLineLabel(line)}</Select.ItemText>
 </Select.Item>
 ))}
 </Select.Viewport>
 </Select.Content>
 </Select.Portal>
 </Select.Root>
 </div>
 ) : null}
 {showCostCenterSelect ? (
 <div className={formDialogFieldClass}>
 <span className={formDialogFieldLabelClass}>{t("calendar.entryDialog.costCenterLabel")}</span>
 <Select.Root
 value={ccValue}
 onValueChange={(v) => {
 setCostCenterFieldError(null);
 props.setOpen((o) => (o ? { ...o, costCenterId: v === V_NONE ? null : v } : o));
 }}
 disabled={props.isPending}
 >
 <Select.Trigger
 className={cn(selectTriggerClass, costCenterFieldError ? "border-[var(--status-bad)]" : "")}
 aria-invalid={costCenterFieldError ? true : undefined}
 >
 <Select.Value placeholder={t("calendar.entryDialog.costCenterPlaceholder")} />
 <Select.Icon className="ml-2 text-muted-foreground">▾</Select.Icon>
 </Select.Trigger>
 <Select.Portal>
 <Select.Content className="z-[2000] overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] shadow-lg">
 <Select.Viewport className="p-1">
 {(costCenters ?? []).map((c) => (
 <Select.Item
 key={c.id}
 value={c.id}
 className="cursor-pointer select-none rounded px-2 py-1 text-sm outline-none data-[highlighted]:bg-[var(--color-neutral-100)]"
 >
 <Select.ItemText>{c.label}</Select.ItemText>
 </Select.Item>
 ))}
 </Select.Viewport>
 </Select.Content>
 </Select.Portal>
 </Select.Root>
 {costCenterFieldError && showCostCenterSelect ? (
 <p className="mt-1 text-sm text-[var(--status-bad-fg)]" role="alert">
 {costCenterFieldError}
 </p>
 ) : null}
 </div>
 ) : null}
 <div className={formDialogFieldClass}>
 <span className={formDialogFieldLabelClass}>{t("calendar.entryDialog.plannedHoursLabel")}</span>
 <Input
 type="text"
 inputMode="decimal"
 className={cn(formDialogControlClass, formSheetControlClass)}
 placeholder={defaultHoursHint ? t("calendar.entryDialog.plannedHoursPlaceholderWithDefault", { hours: defaultHoursHint }) : t("calendar.entryDialog.plannedHoursPlaceholder")}
 value={current.plannedHours ?? ""}
 onChange={(e) => props.setOpen((o) => (o ? { ...o, plannedHours: e.target.value } : o))}
 disabled={props.isPending}
 />
 </div>
 <div className={formDialogFieldClass}>
 <span className={formDialogFieldLabelClass}>{t("calendar.entryDialog.noteLabel")}</span>
 <Textarea
 className={cn("min-h-[4rem]", formSheetControlClass)}
 rows={3}
 value={current.note ?? ""}
 onChange={(e) => props.setOpen((o) => (o ? { ...o, note: e.target.value } : o))}
 disabled={props.isPending}
 />
 </div>
 {rangeError ? (
 <p className="text-sm text-[var(--status-bad-fg)]" role="alert">
 {rangeError}
 </p>
 ) : null}
 </div>
 </ModalDialogBody>
 <SheetFooter className={formDialogFooterClass}>
 <div className="flex w-full items-center justify-between gap-2">
 <Button type="button" className={buttonClasses({ variant: "secondary", size: "sm" })}
 onClick={() => props.setOpen(null)}
 disabled={props.isPending}
 >
 {t("calendar.cancel")}
 </Button>
 <div className="flex items-center gap-2">
 {current.id ? (
 <button
 type="button"
 className={buttonClasses({ variant: "destructive", size: "sm" })}
 onClick={() => {
 const id = current.id;
 if (!id) return;
 void props.onDelete({ id }).then(() => props.setOpen(null));
 }}
 disabled={props.isPending}
 >
 {t("calendar.scheduler.delete")}
 </button>
 ) : null}
 <button
 type="button"
 className={buttonClasses({ variant: "primary", size: "sm" })}
 onClick={() => {
 void (async () => {
 setRangeError(null);
 const nextCode = current.systemCode;
 const nextSys = sysByCode.get(nextCode);
 const forbids = typeForbidsProject(nextCode);
 const allows = !!nextSys?.allows_project || typeNeedsProject(nextCode);
 const projectId = forbids || !allows ? null : current.projectId;
 const needsCc = projectId == null || String(projectId).trim() === "";
 const ccRaw = current.costCenterId && String(current.costCenterId).trim() !== "" ? String(current.costCenterId).trim() : null;
 if (!current.startDate || !current.endDate || current.endDate < current.startDate) {
 setRangeError(t("calendar.scheduler.rangeInvalid"));
 return;
 }
 if (needsCc && !ccRaw) {
 setCostCenterFieldError(t("calendar.entryDialog.costCenterFieldError"));
 return;
 }
 let plannedHours: number | null = null;
 try {
 plannedHours = parsePlannedHoursInput(current.plannedHours.trim() === "" ? null : current.plannedHours);
 } catch {
 return;
 }
 let result: PlanningUpsertSystemResult;
 try {
 result = await props.onSave({
 id: current.id,
 employeeId: current.employeeId,
 startDate: current.startDate,
 endDate: current.endDate,
 systemCode: nextCode,
 projectId,
 projectWorkLineId: projectId ? current.projectWorkLineId : null,
 note: current.note || null,
 costCenterId: needsCc ? ccRaw : null,
 plannedHours,
 });
 } catch {
 setRangeError(t("calendar.scheduler.saveError"));
 return;
 }
 if (!result.ok) {
 if (result.validation.code === PLANNING_VALIDATION_CODES.COST_CENTER_REQUIRED) {
 setCostCenterFieldError(t("calendar.entryDialog.costCenterFieldError"));
 return;
 }
 if (result.validation.code === PLANNING_VALIDATION_CODES.RANGE_OVERLAP) {
 setRangeError(t("calendar.scheduler.overlapError"));
 return;
 }
 if (result.validation.code === PLANNING_VALIDATION_CODES.RANGE_INVALID) {
 setRangeError(t("calendar.scheduler.rangeInvalid"));
 return;
 }
 return;
 }
 props.setOpen(null);
 })();
 }}
 disabled={props.isPending}
 >
 {t("calendar.save")}
 </button>
 </div>
 </div>
 </SheetFooter>
 </CreateSideSheet>
 );
}
