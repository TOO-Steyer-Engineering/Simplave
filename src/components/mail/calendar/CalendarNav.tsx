"use client";

import * as React from "react";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import type { MailAccount } from "@/lib/mail/types";
import type { MailCalendarKind, MailCalendarListItem } from "@/lib/mail/calendar-list";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { CALENDAR_COLOR_PALETTE, calendarColorNameKey } from "@/lib/mail/calendar-colors";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";
import { CalendarAddDialog } from "./CalendarAddDialog";
import {
  type CalendarView,
  daysInMonthGrid,
  localDateKey,
  navigateFocusDate,
} from "@/lib/mail/calendar-utils";

const WEEKDAY_LABELS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

const CALENDAR_VIEWS: CalendarView[] = ["day", "week", "month"];

function CalendarViewGlyph({ view }: { view: CalendarView }) {
  if (view === "day") {
    return (
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
        <rect x="3" y="2.5" width="10" height="11" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }
  if (view === "week") {
    return (
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
        <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M6.5 2.5v11" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
      <rect x="2.5" y="2.5" width="4.5" height="4.5" rx="0.8" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <rect x="9" y="2.5" width="4.5" height="4.5" rx="0.8" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <rect x="2.5" y="9" width="4.5" height="4.5" rx="0.8" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <rect x="9" y="9" width="4.5" height="4.5" rx="0.8" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

type Props = {
  view: CalendarView;
  focusDate: Date;
  onViewChange: (view: CalendarView) => void;
  onFocusDateChange: (date: Date) => void;
  eventCountByDay: Map<string, number>;
  accounts?: MailAccount[];
  calendars?: MailCalendarListItem[];
  onToggleCalendar?: (calendarId: string, visible: boolean) => void;
  onRemoveCalendar?: (calendarId: string) => void;
  onPatchCalendar?: (calendarId: string, patch: { name?: string; color?: string }) => void;
  onShowOnlyCalendar?: (calendarId: string) => void;
  onCalendarsChanged?: () => void;
  addOpen?: boolean;
  onAddOpenChange?: (open: boolean) => void;
  hideDeclined?: boolean;
  onHideDeclinedChange?: (hide: boolean) => void;
};

const SECTION_KINDS: Array<{ kind: MailCalendarKind; labelKey: string }> = [
  { kind: "mine", labelKey: "mail.calendar.myCalendars" },
  { kind: "other", labelKey: "mail.calendar.otherCalendars" },
  { kind: "ics", labelKey: "mail.calendar.otherCalendars" },
  { kind: "person", labelKey: "mail.calendar.peopleCalendars" },
  { kind: "group", labelKey: "mail.calendar.groupCalendars" },
];

const REMOVABLE = new Set<MailCalendarKind>(["local", "ics", "person", "group"]);

function CalendarCheck({
  calendar,
  onToggle,
  onRemove,
  onPatch,
  onShowOnly,
  onRename,
}: {
  calendar: MailCalendarListItem;
  onToggle?: (calendarId: string, visible: boolean) => void;
  onRemove?: (calendarId: string) => void;
  onPatch?: (calendarId: string, patch: { name?: string; color?: string }) => void;
  onShowOnly?: (calendarId: string) => void;
  onRename?: (calendar: MailCalendarListItem) => void;
}) {
  const { t } = useI18n();
  const canRename = calendar.kind === "local" || calendar.kind === "mine";
  const actions: AppContextMenuAction[] = [
    {
      id: "color",
      label: t("mail.calendar.changeColor"),
      children: CALENDAR_COLOR_PALETTE.map((color) => ({
        id: `color-${color}`,
        label: t(calendarColorNameKey(color)),
        checked: calendar.color.toLowerCase() === color.toLowerCase(),
        icon: <span className="size-3 rounded-full" style={{ backgroundColor: color }} />,
        onSelect: () => onPatch?.(calendar.id, { color }),
      })),
    },
    {
      id: "rename",
      label: t("mail.calendar.renameCalendar"),
      hidden: !canRename,
      onSelect: () => onRename?.(calendar),
    },
    {
      id: "only",
      label: t("mail.calendar.showOnlyCalendar"),
      separatorBefore: true,
      onSelect: () => onShowOnly?.(calendar.id),
    },
    {
      id: "visibility",
      label: calendar.visible ? t("mail.calendar.hideCalendar") : t("mail.calendar.showCalendar"),
      onSelect: () => onToggle?.(calendar.id, !calendar.visible),
    },
    {
      id: "remove",
      label: t("mail.calendar.removeCalendar"),
      variant: "destructive",
      separatorBefore: true,
      hidden: !onRemove || !REMOVABLE.has(calendar.kind),
      onSelect: () => onRemove?.(calendar.id),
    },
  ];

  return (
    <li>
      <AppContextMenuSurface
        actions={actions}
        render={<div className="flex min-w-0 items-center gap-2 px-1 py-1" />}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={calendar.visible}
          aria-label={calendar.name}
          className="size-3.5 shrink-0 rounded-full border-2"
          style={{
            borderColor: calendar.color,
            backgroundColor: calendar.visible ? calendar.color : "transparent",
          }}
          onClick={() => onToggle?.(calendar.id, !calendar.visible)}
        />
        <span className="min-w-0 flex-1 truncate text-sm">{calendar.name}</span>
        {calendar.sync_error ? (
          <span className="shrink-0 text-[10px] text-destructive" title={calendar.sync_error}>
            !
          </span>
        ) : null}
      </AppContextMenuSurface>
    </li>
  );
}

export function CalendarNav({
  view,
  focusDate,
  onViewChange,
  onFocusDateChange,
  eventCountByDay,
  accounts = [],
  calendars = [],
  onToggleCalendar,
  onRemoveCalendar,
  onPatchCalendar,
  onShowOnlyCalendar,
  onCalendarsChanged,
  addOpen: addOpenProp,
  onAddOpenChange,
  hideDeclined = false,
  onHideDeclinedChange,
}: Props) {
  const { t } = useI18n();
  const [uncontrolledAddOpen, setUncontrolledAddOpen] = React.useState(false);
  const addOpen = addOpenProp ?? uncontrolledAddOpen;
  const setAddOpen = onAddOpenChange ?? setUncontrolledAddOpen;
  const [renameTarget, setRenameTarget] = React.useState<MailCalendarListItem | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [openSections, setOpenSections] = React.useState<Record<string, boolean>>({});
  const todayKey = localDateKey(new Date());
  const focusKey = localDateKey(focusDate);
  const monthLabel = focusDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const cells = daysInMonthGrid(focusDate);

  function handleDayClick(date: Date) {
    onFocusDateChange(date);
    if (view === "month") onViewChange("day");
  }

  return (
    <div className="@container/calendar-nav flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-transparent">
      <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-transparent">
        <div className="flex min-w-0 items-center gap-1 border-b border-[var(--shell-border-subtle)] px-3 py-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1 px-2"
                  aria-label={t("mail.calendar.filter")}
                />
              }
            >
              <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
                <path d="M2.5 4h11M2.5 8h11M2.5 12h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
              <ChevronDown className="size-3.5 opacity-70" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-56">
              <DropdownMenuItem onClick={() => onHideDeclinedChange?.(false)}>
                <span className="flex size-4 items-center justify-center">
                  <Check className="size-3.5" />
                </span>
                {t("mail.calendar.filterAll")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onHideDeclinedChange?.(!hideDeclined)}>
                <span className="flex size-4 items-center justify-center">
                  {hideDeclined ? <Check className="size-3.5" /> : null}
                </span>
                {t("mail.calendar.hideDeclined")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1 px-2"
                  aria-label={t(`mail.calendar.${view}`)}
                />
              }
            >
              <CalendarViewGlyph view={view} />
              <ChevronDown className="size-3.5 opacity-70" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-40">
              {CALENDAR_VIEWS.map((item) => (
                <DropdownMenuItem key={item} onClick={() => onViewChange(item)}>
                  <span className="flex size-4 items-center justify-center">
                    {view === item ? <Check className="size-3.5" /> : null}
                  </span>
                  <CalendarViewGlyph view={item} />
                  {t(`mail.calendar.${item}`)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={t("mail.calendar.today")}
            onClick={() => {
              onFocusDateChange(new Date());
              onViewChange("day");
            }}
          >
            <CalendarDays />
          </Button>
        </div>

        <div className="min-w-0 border-b border-[var(--shell-border-subtle)] p-3">
        <div className="mb-2 flex items-center justify-between gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onFocusDateChange(navigateFocusDate("month", focusDate, -1))}
            aria-label={t("mail.calendar.previous")}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-0 flex-1 truncate text-center text-xs font-medium capitalize">
            {monthLabel}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onFocusDateChange(navigateFocusDate("month", focusDate, 1))}
            aria-label={t("mail.calendar.next")}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] text-muted-foreground">
          {WEEKDAY_LABELS.map((d) => (
            <div key={d} className="py-0.5 font-medium">
              {d}
            </div>
          ))}
        </div>
        <div className="mt-0.5 grid grid-cols-7 gap-0.5">
          {cells.map((cell) => {
            if (!cell.date) {
              return <div key={cell.key} className="aspect-square" />;
            }
            const key = cell.key;
            const isToday = key === todayKey;
            const isSelected = key === focusKey;
            const count = eventCountByDay.get(key) ?? 0;
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => handleDayClick(cell.date!)}
                className={cn(
                  "relative flex aspect-square flex-col items-center justify-center rounded-md text-xs transition-colors hover:bg-accent",
                  isSelected && "bg-primary text-primary-foreground hover:bg-primary/90",
                  !isSelected && isToday && "ring-1 ring-primary/50"
                )}
              >
                <span>{cell.date.getDate()}</span>
                {count > 0 ? (
                  <span
                    className={cn(
                      "absolute bottom-0.5 h-1 w-1 rounded-full",
                      isSelected ? "bg-primary-foreground" : "bg-primary"
                    )}
                  />
                ) : null}
              </button>
            );
          })}
        </div>
        </div>

        <div className="min-w-0 px-2 py-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full min-w-0 justify-start"
            onClick={() => setAddOpen(true)}
          >
            <Plus />
            <span className="truncate">{t("mail.calendar.addCalendar")}</span>
          </Button>
          {accounts.map((account) => {
            const owned = calendars.filter((calendar) => calendar.account_id === account.id && calendar.kind !== "local");
            if (owned.length === 0) return null;
            const sectionKey = account.id;
            const expanded = openSections[sectionKey] !== false;
            return (
              <div key={account.id} className="mt-2">
                <button
                  type="button"
                  className="flex w-full items-center gap-1 px-1 py-1 text-left text-xs font-medium text-muted-foreground"
                  onClick={() => setOpenSections((current) => ({ ...current, [sectionKey]: !expanded }))}
                >
                  {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                  <span className="truncate">{account.email_address}</span>
                </button>
                {expanded
                  ? SECTION_KINDS.map((section) => {
                      const rows = owned.filter((calendar) =>
                        section.kind === "other"
                          ? calendar.kind === "other" || calendar.kind === "ics"
                          : calendar.kind === section.kind,
                      );
                      if (section.kind === "ics") return null;
                      if (rows.length === 0) return null;
                      const rowKey = `${account.id}:${section.kind}`;
                      const rowsOpen = openSections[rowKey] !== false;
                      return (
                        <div key={rowKey} className="pl-2">
                          <button
                            type="button"
                            className="flex w-full items-center gap-1 px-1 py-1 text-left text-xs text-muted-foreground"
                            onClick={() => setOpenSections((current) => ({ ...current, [rowKey]: !rowsOpen }))}
                          >
                            {rowsOpen ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                            {t(section.labelKey)}
                          </button>
                          {rowsOpen ? (
                            <ul>
                              {rows.map((calendar) => (
                                <CalendarCheck
                                  key={calendar.id}
                                  calendar={calendar}
                                  onToggle={onToggleCalendar}
                                  onRemove={onRemoveCalendar}
                                  onPatch={onPatchCalendar}
                                  onShowOnly={onShowOnlyCalendar}
                                  onRename={(item) => {
                                    setRenameTarget(item);
                                    setRenameValue(item.name);
                                  }}
                                />
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      );
                    })
                  : null}
              </div>
            );
          })}
          {calendars.some((calendar) => calendar.kind === "ics" && !calendar.account_id) ? (
            <div className="mt-3">
              <p className="px-1 py-1 text-xs font-medium text-muted-foreground">{t("mail.calendar.otherCalendars")}</p>
              <ul>
                {calendars
                  .filter((calendar) => calendar.kind === "ics" && !calendar.account_id)
                  .map((calendar) => (
                    <CalendarCheck
                      key={calendar.id}
                      calendar={calendar}
                      onToggle={onToggleCalendar}
                      onRemove={onRemoveCalendar}
                      onPatch={onPatchCalendar}
                      onShowOnly={onShowOnlyCalendar}
                      onRename={(item) => {
                        setRenameTarget(item);
                        setRenameValue(item.name);
                      }}
                    />
                  ))}
              </ul>
            </div>
          ) : null}
          {calendars.some((calendar) => calendar.kind === "local") ? (
            <div className="mt-3">
              <p className="px-1 py-1 text-xs font-medium text-muted-foreground">{t("mail.calendar.onMyComputer")}</p>
              <ul>
                {calendars
                  .filter((calendar) => calendar.kind === "local")
                  .map((calendar) => (
                    <CalendarCheck
                      key={calendar.id}
                      calendar={calendar}
                      onToggle={onToggleCalendar}
                      onRemove={onRemoveCalendar}
                      onPatch={onPatchCalendar}
                      onShowOnly={onShowOnlyCalendar}
                      onRename={(item) => {
                        setRenameTarget(item);
                        setRenameValue(item.name);
                      }}
                    />
                  ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
      <Dialog open={renameTarget != null} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("mail.calendar.renameCalendar")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="calendar-rename">{t("mail.calendar.calendarName")}</Label>
            <Input
              id="calendar-rename"
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              disabled={!renameValue.trim() || !renameTarget}
              onClick={() => {
                if (!renameTarget || !renameValue.trim()) return;
                onPatchCalendar?.(renameTarget.id, { name: renameValue.trim() });
                setRenameTarget(null);
              }}
            >
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <CalendarAddDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        accounts={accounts}
        onCreated={() => onCalendarsChanged?.()}
      />
    </div>
  );
}
