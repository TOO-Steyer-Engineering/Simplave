"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { fetchTicketDetailAction } from "@/app/(main)/support/tickets/actions";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useT } from "@/i18n/useT";
import { useSupportTicketDialog } from "@/lib/support/support-ticket-dialog-context";
import type {
  SupportAttachmentRow,
  SupportMessageRow,
  SupportTicketRow,
} from "@/lib/support/support-ticket-types";

const SupportTicketThread = dynamic(
  () =>
    import("@/components/support/SupportTicketThread").then((mod) => mod.SupportTicketThread),
  { ssr: false },
);

type TicketDetail = {
  ticket: SupportTicketRow;
  messages: Array<SupportMessageRow & { attachments: SupportAttachmentRow[] }>;
};

export function SupportTicketDialogHost() {
  const { ticketId, closeTicket } = useSupportTicketDialog();
  const t = useT();
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!ticketId) {
      setDetail(null);
      setError(false);
      return;
    }
    let cancelled = false;
    setDetail(null);
    setError(false);
    void fetchTicketDetailAction(ticketId).then((data) => {
      if (cancelled) return;
      if (!data) {
        setError(true);
        return;
      }
      setDetail(data);
    });
    return () => {
      cancelled = true;
    };
  }, [ticketId]);

  const open = Boolean(ticketId);

  return (
    <CreateSideSheet open={open} onOpenChange={(next) => { if (!next) closeTicket(); }}>
      {open ? (
        <>
          <SheetHeader className="shrink-0">
            <SheetTitle>{detail?.ticket.subject ?? t("support.tickets.title")}</SheetTitle>
          </SheetHeader>
          {error ? (
            <p role="alert" className="px-4 pb-4 text-sm text-destructive">
              {t("common.error")}
            </p>
          ) : null}
          {detail ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <SupportTicketThread ticket={detail.ticket} initialMessages={detail.messages} />
            </div>
          ) : null}
        </>
      ) : null}
    </CreateSideSheet>
  );
}
