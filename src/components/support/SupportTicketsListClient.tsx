"use client";

import Link from "next/link";
import { MessageSquarePlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { useOpenSupportTicket } from "@/lib/support/support-ticket-dialog-context";
import type { SupportTicketRow } from "@/lib/support/support-ticket-types";

type Props = {
  tickets: SupportTicketRow[];
  onCreateClick?: () => void;
};

export function SupportTicketsListClient({ tickets, onCreateClick }: Props) {
  const { t } = useI18n();
  const { dateTime } = useRegionalFormatters();
  const openSupportTicket = useOpenSupportTicket();

  if (tickets.length === 0) {
    return (
      <div className="ui-section flex flex-col items-center justify-center gap-4 px-6 py-12 text-center">
        <div className="rounded-full bg-muted p-3 text-muted-foreground">
          <MessageSquarePlus className="size-6" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">{t("support.tickets.empty")}</p>
          <p className="text-sm text-muted-foreground">{t("support.tickets.empty_hint")}</p>
        </div>
        {onCreateClick ? (
          <Button type="button" size="sm" onClick={onCreateClick}>
            {t("support.tickets.new.title")}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="ui-section overflow-hidden p-0">
      <ul className="divide-y divide-[var(--shell-border-subtle)]">
        {tickets.map((ticket) => (
          <li key={ticket.id}>
            <Link
              href={Routes.support.ticket(ticket.id)}
              className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
              onClick={(event) => {
                event.preventDefault();
                openSupportTicket(ticket.id);
              }}
            >
              <div className="min-w-0">
                <div className="truncate font-medium">{ticket.subject}</div>
                <div className="text-xs text-muted-foreground">
                  {t(`support.ticket.type.${ticket.type}`)} · {t(`support.tickets_module.${ticket.module}`)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                <span className="rounded-md bg-muted px-2 py-0.5">{ticket.status}</span>
                <span>{dateTime(ticket.updated_at)}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
