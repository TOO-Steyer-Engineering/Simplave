import { Suspense } from "react";

import { SupportTicketsPageClient } from "@/components/support/SupportTicketsPageClient";
import {
  listSupportTickets,
  syncActiveSupportTicketsFromHub,
} from "@/lib/support/support-tickets.server";

export default async function SupportTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string }>;
}) {
  const { success } = await searchParams;
  await syncActiveSupportTicketsFromHub().catch(() => undefined);
  const tickets = await listSupportTickets().catch(() => []);

  return (
    <Suspense fallback={null}>
      <SupportTicketsPageClient tickets={tickets} showSuccess={success === "1"} />
    </Suspense>
  );
}
