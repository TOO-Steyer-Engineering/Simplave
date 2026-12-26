"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useSupportTicketDialog } from "@/lib/support/support-ticket-dialog-context";
import { Routes } from "@/lib/routes";

export function SupportTicketRouteOpener({ ticketId }: { ticketId: string }) {
  const { openTicket } = useSupportTicketDialog();
  const router = useRouter();

  useEffect(() => {
    openTicket(ticketId);
    router.replace(Routes.support.tickets);
  }, [openTicket, router, ticketId]);

  return null;
}
