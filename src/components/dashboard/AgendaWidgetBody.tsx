"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { WidgetBodySkeleton } from "@/components/ui/loading-skeletons";
import {
  financeViewDialogContentClass,
  financeViewDialogFooterClass,
  FinanceViewDialogCloseButton,
} from "@/components/finance/FinanceViewDialogParts";
import { CalendarEventDetail } from "@/components/mail/calendar/CalendarEventDetail";
import { useT } from "@/i18n/useT";
import {
  getUpcomingAgenda,
  type AgendaResult,
} from "@/app/(main)/dashboard/_actions/agenda";
import type { AgendaEvent } from "@/lib/dashboard/aggregations/agenda";
import { appToast } from "@/lib/ui/app-toast";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { cn } from "@/lib/utils";

function formatWhen(event: AgendaEvent, allDayLabel: string): string {
  if (event.all_day) return allDayLabel;
  return new Date(event.starts_at).toLocaleString(undefined, {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AgendaWidgetBody() {
  const t = useT();
  const [events, setEvents] = useState<AgendaEvent[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [openEventId, setOpenEventId] = useState<string | null>(null);
  const [detailRefresh, setDetailRefresh] = useState(0);

  const refresh = useCallback(async () => {
    setLoadFailed(false);
    const res: AgendaResult = await getUpcomingAgenda();
    if (res.ok) {
      setEvents(res.events);
    } else {
      setEvents(null);
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleInvitation = useCallback(
    async (eventId: string, response: "accepted" | "declined" | "tentative") => {
      const res = await fetch("/api/calendar/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, response }),
      });
      if (!res.ok) {
        appToast.error(t("saveState.feedback.saveFailed"));
        return;
      }
      setDetailRefresh((n) => n + 1);
    },
    [t],
  );

  if (loadFailed) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-[var(--shell-text-secondary)]">
          {t("dashboard.panels.agendaBody.error")}
        </p>
        <Button type="button" size="xs" variant="outline" onClick={() => void refresh()}>
          {t("dashboard.panels.agendaBody.retry")}
        </Button>
      </div>
    );
  }

  if (!events) {
    return <WidgetBodySkeleton rows={4} />;
  }

  if (events.length === 0) {
    return (
      <p className="text-sm text-[var(--shell-text-secondary)]">
        {t("dashboard.panels.agendaBody.empty")}
      </p>
    );
  }

  const allDayLabel = t("dashboard.panels.agendaBody.allDay");

  return (
    <>
      <ul className="flex flex-col gap-2">
        {events.map((event) => {
          const when = formatWhen(event, allDayLabel);
          const secondary = event.location ? `${when} · ${event.location}` : when;
          return (
            <li
              key={event.id}
              className="flex flex-col gap-0.5 border-b border-[var(--shell-border-subtle)] pb-2 last:border-b-0 last:pb-0"
            >
              <button
                type="button"
                onClick={() => setOpenEventId(event.id)}
                className={cn(
                  shellInlineLinkClasses(
                    "truncate text-left text-sm font-semibold text-[var(--shell-text-primary)]",
                  ),
                )}
              >
                {event.subject}
              </button>
              <span className="truncate text-xs text-[var(--shell-text-secondary)]">{secondary}</span>
            </li>
          );
        })}
      </ul>
      <Dialog
        open={openEventId !== null}
        onOpenChange={(open) => {
          if (!open) setOpenEventId(null);
        }}
      >
        <DialogContent className={financeViewDialogContentClass} open={openEventId !== null}>
          <DialogHeader className="sr-only">
            <DialogTitle>{t("mail.calendar.title")}</DialogTitle>
            <DialogDescription>{t("mail.calendar.title")}</DialogDescription>
          </DialogHeader>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <CalendarEventDetail
              key={`${openEventId ?? "none"}-${detailRefresh}`}
              eventId={openEventId}
              inSheet
              onInvitation={handleInvitation}
            />
          </div>
          <DialogFooter className={financeViewDialogFooterClass} bleed={false}>
            <FinanceViewDialogCloseButton onClick={() => setOpenEventId(null)}>
              {t("common.close")}
            </FinanceViewDialogCloseButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
