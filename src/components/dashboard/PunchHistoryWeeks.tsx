"use client";

import { ChevronDown } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { useLocale, useT } from "@/i18n/useT";
import { notifyPunchChanged, PUNCH_CHANGED_EVENT, type PunchHistoryWeek } from "@/lib/hr/punch-history";
import { cn } from "@/lib/utils";
import { formatCompactDay, formatWeekRange } from "@/lib/self-service/timesheet-weeks";
import { getPunchHistory } from "@/app/(main)/dashboard/_actions/punch-clock";
import { QuickTimeEntryDialog } from "@/app/(main)/dashboard/self-service/timetracking/QuickTimeEntryDialog";
import { browserTimeZone } from "@/lib/regional/browser-time-zone";

function formatHours(hours: number, locale: string): string {
  return hours.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Aufklappbare Liste „Meine Stunden“: KW mit Summe, darunter die Tage (Tippen = bearbeiten). */
export function PunchHistoryWeeks({ className }: { className?: string }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [weeks, setWeeks] = useState<PunchHistoryWeek[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [editDay, setEditDay] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const load = useCallback(() => {
    startTransition(async () => {
      try {
        const res = await getPunchHistory(8, browserTimeZone());
        if (res.ok) {
          setWeeks(res.weeks);
          setEmployeeId(res.employeeId);
          setFailed(false);
        } else {
          setFailed(true);
        }
      } catch {
        setFailed(true);
      }
    });
  }, []);

  // Nach Stempeln oder manuellem Eintrag neu laden, wenn die Liste offen ist.
  useEffect(() => {
    const onChanged = () => {
      if (openRef.current) load();
    };
    window.addEventListener(PUNCH_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(PUNCH_CHANGED_EVENT, onChanged);
  }, [load]);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) load();
  }

  return (
    <div className={cn("space-y-2", className)} data-punch-history-weeks>
      <Button type="button" variant="ghost" size="sm" className="w-full justify-between" onClick={toggle}>
        {open ? t("dashboard.panels.punch.weeksHide") : t("dashboard.panels.punch.weeksShow")}
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </Button>
      {open ? (
        pending && !weeks ? (
          <p className="text-xs text-[var(--shell-text-secondary)]">…</p>
        ) : failed && !weeks ? (
          <p className="text-xs text-[var(--shell-text-secondary)]">{t("dashboard.panels.punch.errors.generic")}</p>
        ) : !weeks || weeks.length === 0 ? (
          <p className="text-xs text-[var(--shell-text-secondary)]">{t("dashboard.panels.punch.weeksEmpty")}</p>
        ) : (
          <div className="space-y-3">
            {weeks.map((week) => (
              <section
                key={`${week.isoWeekYear}-${week.isoWeek}`}
                className="overflow-hidden rounded-[6px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg,var(--shell-main-bg))]"
              >
                <header className="flex items-baseline justify-between gap-3 bg-muted px-3 py-2">
                  <h4 className="m-0 text-sm font-semibold">
                    {t("dashboard.panels.punch.weekLabel", { week: String(week.isoWeek) })}
                    <span className="ml-2 text-xs font-normal text-[var(--shell-text-secondary)] tabular-nums">
                      {formatWeekRange(week.from, week.to)}
                    </span>
                  </h4>
                  <span className="text-sm font-semibold tabular-nums">{formatHours(week.hours, locale)} h</span>
                </header>
                <ul className="m-0 list-none divide-y divide-[var(--shell-border-subtle)] p-0">
                  {week.days.map((day) => (
                    <li key={day.date}>
                      <button
                        type="button"
                        className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left active:bg-[var(--shell-muted-bg)] disabled:cursor-default"
                        onClick={() => setEditDay(day.date)}
                        disabled={!employeeId}
                        aria-label={`${t("dashboard.panels.punch.editDay")}: ${formatCompactDay(day.date, locale)}`}
                      >
                        <span className="w-[4.5rem] shrink-0 text-sm font-medium tabular-nums">
                          {formatCompactDay(day.date, locale)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm tabular-nums">
                            {day.start}–{day.end}
                            {day.breakMinutes > 0
                              ? ` · ${t("dashboard.panels.punch.breakShort", { minutes: String(day.breakMinutes) })}`
                              : ""}
                          </span>
                          <span className="block truncate text-xs text-[var(--shell-text-secondary)]">
                            {day.projects.length > 0
                              ? day.projects.join(", ")
                              : t("dashboard.panels.punch.internalOnly")}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums">
                          {formatHours(day.hours, locale)} h
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )
      ) : null}
      {employeeId ? (
        <QuickTimeEntryDialog
          employeeId={employeeId}
          open={editDay !== null}
          day={editDay}
          onOpenChange={(next) => {
            if (!next) setEditDay(null);
          }}
          onChanged={() => notifyPunchChanged()}
        />
      ) : null}
    </div>
  );
}
