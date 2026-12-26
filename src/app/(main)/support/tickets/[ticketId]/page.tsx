import { notFound, redirect } from "next/navigation";

import { SupportTicketRouteOpener } from "@/components/support/SupportTicketRouteOpener";
import { createClient } from "@/lib/database/server";
import { getSupportTicket, syncSupportTicketFromHub } from "@/lib/support/support-tickets.server";

export default async function SupportTicketDetailPage({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  const { ticketId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  if (ticketId) {
    await syncSupportTicketFromHub(ticketId).catch(() => undefined);
  }

  const detail = await getSupportTicket(ticketId);
  if (!detail) notFound();

  return <SupportTicketRouteOpener ticketId={ticketId} />;
}
