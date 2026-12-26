"use client";

import * as React from "react";
import Link from "next/link";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { projectHubNavLinkClass } from "@/lib/projects/project-hub-nav";
import { Routes } from "@/lib/routes";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { MonthPicker } from "@/components/ui/month-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";
import { TableSkeleton } from "@/components/ui/loading-skeletons";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import {
  AppTable,
  AppTableBody,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableRow,
} from "@/components/ui/app-table";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import {
  APP_TABLE_SHELL_INSET_CLASS,
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_CELL_MUTED_CLASS,
  LIST_TABLE_CLASS,
  LIST_TABLE_HEAD_CLASS,
} from "@/lib/ui/list-table-patterns";
import { groupTimeEntriesByIsoWeek } from "@/lib/projects/group-time-entries-by-iso-week";
import { formatWorkLineLabel, workLineLabelsByEmployeeDate } from "@/lib/projects/project-work-lines";

import { mergeProjectHours, projectSegmentsToRows } from "@/lib/projects/project-segment-hours";
import {
  ProjectTimesheetReportDialog,
  type TimesheetReportMember,
} from "@/components/projects/ProjectTimesheetReportDialog";

const I18N = "projects.view.timeEntries";

type Employee = {
  id: string;
  first_name: string;
  last_name: string;
  employee_number: string | null;
};

type TimeEntry = {
  id: string;
  employee_id: string;
  entry_date: string;
  start_time: string | null;
  end_time: string | null;
  break_minutes: number;
  worked_hours: number;
  description: string | null;
};

type Props = {
  projectId: string;
  variant?: "compact" | "full";
  showMonthFilter?: boolean;
  onOpenEntry?: (employeeId: string, entryDate: string) => void;
  className?: string;
  /** Gesetzt = „Stundenbericht einlesen“ anbieten (Auswahl: Projektmitglieder). */
  reportMembers?: TimesheetReportMember[] | null;
};

function employeeLabel(emp: Employee): string {
  const number = emp.employee_number ? ` (#${emp.employee_number})` : "";
  return `${emp.last_name}, ${emp.first_name}${number}`;
}

const WEEK_STRIPE_A =
  "bg-[color-mix(in_srgb,var(--shell-border-subtle)_28%,var(--shell-card-bg))]";
const WEEK_STRIPE_B = "bg-transparent";

export function ProjectTimeEntriesPanel({
  projectId,
  variant = "full",
  showMonthFilter = true,
  onOpenEntry,
  reportMembers = null,
  className,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const [entries, setEntries] = React.useState<TimeEntry[]>([]);
  const [employees, setEmployees] = React.useState<Employee[]>([]);
  const [employeeById, setEmployeeById] = React.useState<Map<string, Employee>>(new Map());
  const [workLineByEntry, setWorkLineByEntry] = React.useState<Map<string, string>>(new Map());
  const [loading, setLoading] = React.useState(true);
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState("");
  const [myEmployeeId, setMyEmployeeId] = React.useState("");
  const [limitToMonth, setLimitToMonth] = React.useState(false);
  const [reportOpen, setReportOpen] = React.useState(false);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [selectedMonth, setSelectedMonth] = React.useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });

  React.useEffect(() => {
    const supabase = createSupabaseClient();
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const { data: auth } = await supabase.auth.getUser();
        if (auth?.user && !cancelled) {
          const { data: me } = await supabase
            .from("hr_core_employees")
            .select("id")
            .eq("user_id", auth.user.id)
            .maybeSingle();
          if (!cancelled) setMyEmployeeId((me?.id as string | undefined) ?? "");
        }

        const { data: empIdRows } = await supabase
          .from("hr_core_time_entries")
          .select("employee_id")
          .eq("project_id", projectId);

        // Gestempelte Projektzeit steht in den Stempel-Abschnitten, nicht in den Tageszeilen.
        const { data: allSegRows } = await supabase
          .from("hr_core_work_session_segments")
          .select("employee_id, started_at, ended_at, hr_core_work_sessions!inner(work_date)")
          .eq("project_id", projectId)
          .eq("segment_type", "PROJECT")
          .not("ended_at", "is", null);
        const projectSegments = (allSegRows ?? []).flatMap((row) => {
          const session = row.hr_core_work_sessions as { work_date?: string } | { work_date?: string }[] | null;
          const workDate = Array.isArray(session) ? session[0]?.work_date : session?.work_date;
          if (!row.employee_id || !workDate) return [];
          return [
            {
              employee_id: String(row.employee_id),
              work_date: String(workDate),
              started_at: String(row.started_at),
              ended_at: (row.ended_at as string | null) ?? null,
            },
          ];
        });

        const rosterIds = [
          ...new Set([
            ...(empIdRows ?? []).map((row) => row.employee_id as string),
            ...projectSegments.map((seg) => seg.employee_id),
          ]),
        ];

        let query = supabase
          .from("hr_core_time_entries")
          .select(
            "id, employee_id, entry_date, start_time, end_time, break_minutes, worked_hours, description",
          )
          .eq("project_id", projectId)
          .order("entry_date", { ascending: false });

        if (selectedEmployeeId) {
          query = query.eq("employee_id", selectedEmployeeId);
        }

        if (limitToMonth) {
          const monthStart = `${selectedMonth}-01`;
          const nextMonth = new Date(monthStart);
          nextMonth.setMonth(nextMonth.getMonth() + 1);
          const monthEnd = new Date(nextMonth.getTime() - 1)
            .toISOString()
            .slice(0, 10);
          query = query.gte("entry_date", monthStart).lte("entry_date", monthEnd);
        }

        const { data } = await query;
        let segmentRows = projectSegmentsToRows(projectSegments);
        if (selectedEmployeeId) {
          segmentRows = segmentRows.filter((row) => row.employee_id === selectedEmployeeId);
        }
        if (limitToMonth) {
          segmentRows = segmentRows.filter((row) => row.entry_date.startsWith(selectedMonth));
        }
        const rows = mergeProjectHours((data ?? []) as TimeEntry[], segmentRows) as TimeEntry[];
        if (cancelled) return;

        setEntries(rows);

        const { data: segRows } = await supabase
          .from("hr_core_work_session_segments")
          .select("employee_id, project_work_line_id, hr_core_work_sessions!inner(work_date)")
          .eq("project_id", projectId)
          .not("project_work_line_id", "is", null);
        const lineIds = [
          ...new Set(
            (segRows ?? [])
              .map((row) => row.project_work_line_id as string | null)
              .filter((id): id is string => Boolean(id)),
          ),
        ];
        const { data: lineRows } =
          lineIds.length > 0
            ? await supabase.from("project_work_lines").select("id, position, title").in("id", lineIds)
            : { data: [] as Array<{ id: string; position: number; title: string }> };
        const titleById = new Map(
          (lineRows ?? []).map((line) => [
            line.id,
            formatWorkLineLabel({ position: Number(line.position), title: String(line.title) }),
          ]),
        );
        const labelRows: Array<{ employeeId: string; workDate: string; title: string }> = [];
        for (const row of segRows ?? []) {
          const lineId = row.project_work_line_id as string | null;
          const session = row.hr_core_work_sessions as { work_date?: string } | { work_date?: string }[] | null;
          const workDate = Array.isArray(session) ? session[0]?.work_date : session?.work_date;
          const title = lineId ? titleById.get(lineId) : null;
          if (row.employee_id && workDate && title) {
            labelRows.push({ employeeId: String(row.employee_id), workDate: String(workDate), title });
          }
        }
        if (!cancelled) setWorkLineByEntry(workLineLabelsByEmployeeDate(labelRows));

        if (rosterIds.length === 0) {
          setEmployees([]);
          setEmployeeById(new Map());
          return;
        }

        const { data: employeeRows } = await supabase
          .from("hr_core_employees")
          .select("id, first_name, last_name, employee_number")
          .in("id", rosterIds);

        if (cancelled) return;

        const roster = ((employeeRows ?? []) as Employee[]).slice().sort((a, b) => {
          const last = a.last_name.localeCompare(b.last_name, undefined, { sensitivity: "base" });
          if (last !== 0) return last;
          return a.first_name.localeCompare(b.first_name, undefined, { sensitivity: "base" });
        });
        setEmployees(roster);
        setEmployeeById(new Map(roster.map((e) => [e.id, e])));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [projectId, selectedMonth, limitToMonth, selectedEmployeeId, reloadKey]);

  const totalHours = entries.reduce((sum, e) => sum + e.worked_hours, 0);
  const weekGroups = React.useMemo(
    () => groupTimeEntriesByIsoWeek(entries),
    [entries],
  );

  function labelForEmployeeId(employeeId: string): string {
    const emp = employeeById.get(employeeId);
    return emp ? employeeLabel(emp) : employeeId;
  }

  const colSpan = (variant === "full" ? 8 : 6) + (onOpenEntry ? 1 : 0);
  const filtersActive = Boolean(selectedEmployeeId) || limitToMonth;
  const signHref = `${Routes.selfService.timetracking}?month=${encodeURIComponent(selectedMonth)}&projectId=${encodeURIComponent(projectId)}&sign=1`;

  const filterRow = (
    <div
      data-time-entries-filter-row
      className="flex shrink-0 items-center justify-between gap-2"
    >
      <div className="min-w-0 truncate text-sm text-muted-foreground">
        {t(`${I18N}.summary`, {
          hours: totalHours.toFixed(1),
          count: entries.length,
        })}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {myEmployeeId ? (
          <Button
            type="button"
            size="sm"
            variant={selectedEmployeeId === myEmployeeId ? "default" : "outline"}
            className="h-7 rounded-[5px] px-2 text-xs"
            onClick={() =>
              setSelectedEmployeeId((current) => (current === myEmployeeId ? "" : myEmployeeId))
            }
          >
            {t(`${I18N}.employeeMe`)}
          </Button>
        ) : null}
        <Link
          href={signHref}
          className={buttonClasses({
            variant: "outline",
            size: "sm",
            className: "h-7 rounded-[5px] px-2 text-xs",
          })}
        >
          {t(`${I18N}.exportSign`)}
        </Link>
        {reportMembers ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 rounded-[5px] px-2 text-xs"
            onClick={() => setReportOpen(true)}
          >
            {t(`${I18N}.report.open`)}
          </Button>
        ) : null}
        <Popover>
        <BrowseScopePopoverTrigger
          ariaLabel={t("common.filter")}
          filtersActive={filtersActive}
        />
        <PopoverContent
          className="w-80 max-w-[calc(100vw-2rem)]"
          align="end"
          side="bottom"
          sideOffset={8}
        >
          <PopoverHeader>
            <PopoverTitle>{t("common.filter")}</PopoverTitle>
          </PopoverHeader>
          <div className="grid gap-2">
            {showMonthFilter ? (
              <>
                <div className={formDialogFieldStackClass}>
                  <span className="text-xs font-medium text-muted-foreground">
                    {t(`${I18N}.month`)}
                  </span>
                  <MonthPicker
                    className={formDialogControlClass}
                    value={selectedMonth}
                    onChange={setSelectedMonth}
                    disabled={!limitToMonth}
                    aria-label={t(`${I18N}.month`)}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={limitToMonth}
                    onCheckedChange={(checked) => setLimitToMonth(checked === true)}
                  />
                  <span>{t(`${I18N}.limitToMonth`)}</span>
                </label>
              </>
            ) : null}
            <div className={formDialogFieldStackClass}>
              <span className="text-xs font-medium text-muted-foreground">
                {t(`${I18N}.employeeFilter`)}
              </span>
              <NativeSelect
                aria-label={t(`${I18N}.employeeFilter`)}
                className={formDialogControlClass}
                value={selectedEmployeeId}
                onChange={(event) => setSelectedEmployeeId(event.target.value)}
              >
                <NativeSelectOption value="">{t(`${I18N}.employeeAll`)}</NativeSelectOption>
                {employees.map((emp) => (
                  <NativeSelectOption key={emp.id} value={emp.id}>
                    {employeeLabel(emp)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          </div>
        </PopoverContent>
      </Popover>
      </div>
    </div>
  );

  function clockPart(value: string | null): string {
    return value ? value.slice(0, 5) : "—";
  }

  if (variant === "compact") {
    return (
      <div className={cn("space-y-3", className)}>
        {filterRow}
        {loading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t(`${I18N}.empty`)}</p>
        ) : (
          <div className="max-h-56 overflow-auto rounded-[2px] border">
            <table className="min-w-full text-sm">
              <thead className="sticky top-0 z-10 bg-muted">
                <tr>
                  <th className="border-b bg-muted px-2 py-1 text-left font-medium">{t(`${I18N}.colKw`)}</th>
                  <th className="border-b bg-muted px-2 py-1 text-left font-medium">{t(`${I18N}.colDate`)}</th>
                  <th className="border-b bg-muted px-2 py-1 text-left font-medium">{t(`${I18N}.colEmployee`)}</th>
                  <th className="border-b bg-muted px-2 py-1 text-left font-medium">{t(`${I18N}.colStart`)}</th>
                  <th className="border-b bg-muted px-2 py-1 text-left font-medium">{t(`${I18N}.colEnd`)}</th>
                  <th className="border-b bg-muted px-2 py-1 text-right font-medium">{t(`${I18N}.colHours`)}</th>
                  {onOpenEntry ? <th className="border-b bg-muted px-2 py-1 font-medium" /> : null}
                </tr>
              </thead>
              <tbody>
                {weekGroups.map((group) =>
                  group.entries.map((entry) => (
                    <tr
                      key={entry.id}
                      data-week-contrast={group.isoWeek}
                      className={cn(
                        "border-b last:border-0 whitespace-nowrap",
                        group.isoWeek % 2 === 0 ? WEEK_STRIPE_A : WEEK_STRIPE_B,
                      )}
                    >
                      <td className="px-2 py-1 tabular-nums">{group.isoWeek}</td>
                      <td className="px-2 py-1 tabular-nums">{fmt.date(entry.entry_date) || entry.entry_date}</td>
                      <td className="px-2 py-1">{labelForEmployeeId(entry.employee_id)}</td>
                      <td className="px-2 py-1 tabular-nums text-muted-foreground">{clockPart(entry.start_time)}</td>
                      <td className="px-2 py-1 tabular-nums text-muted-foreground">{clockPart(entry.end_time)}</td>
                      <td className="px-2 py-1 text-right font-medium tabular-nums">
                        {entry.worked_hours.toFixed(1)}
                      </td>
                      {onOpenEntry ? (
                        <td className="px-2 py-1 text-right">
                          <button
                            type="button"
                            className="ui-link text-xs"
                            onClick={() => onOpenEntry(entry.employee_id, entry.entry_date)}
                          >
                            {t(`${I18N}.openInHr`)}
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  )),
                )}
                <tr className="font-semibold">
                  <td colSpan={5} className="px-2 py-1.5">
                    {t(`${I18N}.grandTotal`)}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{totalHours.toFixed(1)}</td>
                  {onOpenEntry ? <td /> : null}
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <Link
          href={`/dashboard/projects/${projectId}/work/zeiterfassung`}
          className={projectHubNavLinkClass}
        >
          {t(`${I18N}.showFullList`)}
        </Link>
      </div>
    );
  }

  return (
    <ListBrowsePageFrame className={className}>
      {filterRow}
      <ListBrowseTableSlot className="-mx-4">
        {loading ? (
          <TableSkeleton rows={8} columns={8} />
        ) : (
          <AppTable
            className={LIST_TABLE_CLASS}
            shellClassName={APP_TABLE_SHELL_INSET_CLASS}
          >
            <AppTableHeader>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colKw`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colDate`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colEmployee`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colStart`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colEnd`)}</AppTableHead>
                <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "text-right")}>
                  {t(`${I18N}.colHours`)}
                </AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colWorkLine`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colDescription`)}</AppTableHead>
                {onOpenEntry ? <AppTableHead className={LIST_TABLE_HEAD_CLASS} /> : null}
              </TableRow>
            </AppTableHeader>
            <AppTableBody>
              {entries.length === 0 ? (
                <AppTableEmptyRow colSpan={colSpan}>{t(`${I18N}.empty`)}</AppTableEmptyRow>
              ) : (
                <>
                  {weekGroups.flatMap((group) =>
                    group.entries.map((entry) => (
                      <TableRow
                        key={entry.id}
                        data-week-contrast={group.isoWeek}
                        className={cn(
                          "whitespace-nowrap",
                          group.isoWeek % 2 === 0 ? WEEK_STRIPE_A : WEEK_STRIPE_B,
                        )}
                      >
                        <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "py-1 tabular-nums")}>
                          {group.isoWeek}
                        </AppTableCell>
                        <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "py-1 tabular-nums")}>
                          {fmt.date(entry.entry_date) || entry.entry_date}
                        </AppTableCell>
                        <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "py-1")}>
                          {labelForEmployeeId(entry.employee_id)}
                        </AppTableCell>
                        <AppTableCell className={cn(LIST_TABLE_CELL_MUTED_CLASS, "py-1 tabular-nums")}>
                          {clockPart(entry.start_time)}
                        </AppTableCell>
                        <AppTableCell className={cn(LIST_TABLE_CELL_MUTED_CLASS, "py-1 tabular-nums")}>
                          {clockPart(entry.end_time)}
                        </AppTableCell>
                        <AppTableCell
                          className={cn(LIST_TABLE_CELL_CLASS, "py-1 text-right font-medium tabular-nums")}
                        >
                          {entry.worked_hours.toFixed(1)}
                        </AppTableCell>
                        <AppTableCell className={cn(LIST_TABLE_CELL_MUTED_CLASS, "max-w-[16rem] truncate py-1")}>
                          {workLineByEntry.get(`${entry.employee_id}|${entry.entry_date}`) || "—"}
                        </AppTableCell>
                        <AppTableCell
                          className={cn(LIST_TABLE_CELL_MUTED_CLASS, "max-w-[20rem] truncate py-1")}
                          title={entry.description ?? undefined}
                        >
                          {entry.description || "—"}
                        </AppTableCell>
                        {onOpenEntry ? (
                          <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "py-1 text-right")}>
                            <button
                              type="button"
                              className="ui-link text-xs"
                              onClick={() => onOpenEntry(entry.employee_id, entry.entry_date)}
                            >
                              {t(`${I18N}.openInHr`)}
                            </button>
                          </AppTableCell>
                        ) : null}
                      </TableRow>
                    )),
                  )}
                  <TableRow>
                    <AppTableCell colSpan={5} className={cn(LIST_TABLE_CELL_CLASS, "py-1.5 font-semibold")}>
                      {t(`${I18N}.grandTotal`)}
                    </AppTableCell>
                    <AppTableCell
                      className={cn(LIST_TABLE_CELL_CLASS, "py-1.5 text-right font-semibold tabular-nums")}
                    >
                      {totalHours.toFixed(1)}
                    </AppTableCell>
                    <AppTableCell colSpan={onOpenEntry ? 3 : 2} />
                  </TableRow>
                </>
              )}
            </AppTableBody>
          </AppTable>
        )}
      </ListBrowseTableSlot>
      <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {entries.length} / {entries.length}
      </p>
      {reportMembers ? (
        <ProjectTimesheetReportDialog
          open={reportOpen}
          onOpenChange={setReportOpen}
          projectId={projectId}
          members={reportMembers}
          onSaved={() => setReloadKey((k) => k + 1)}
        />
      ) : null}
    </ListBrowsePageFrame>
  );
}
