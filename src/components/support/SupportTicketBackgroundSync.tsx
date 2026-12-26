"use client";

import { useEffect, useRef } from "react";

const SYNC_INTERVAL_MS = 60_000;
export const SUPPORT_TICKET_SYNC_EVENT = "easyerp:support-tickets-synced";

/**
 * Polls vendor-hub for support replies and triggers notification refresh.
 * Mounted once in the main shell so ticket creators see bell updates without opening a ticket.
 */
export function SupportTicketBackgroundSync() {
  const syncingRef = useRef(false);

  useEffect(() => {
    async function runSync() {
      if (syncingRef.current) return;
      syncingRef.current = true;
      try {
        const res = await fetch("/api/support/tickets/sync", { method: "POST" });
        if (!res.ok) return;
        const data = (await res.json()) as { synced?: number };
        if ((data.synced ?? 0) > 0) {
          window.dispatchEvent(new CustomEvent(SUPPORT_TICKET_SYNC_EVENT));
        }
      } catch {
        /* offline / hub unavailable */
      } finally {
        syncingRef.current = false;
      }
    }

    void runSync();
    const interval = window.setInterval(() => void runSync(), SYNC_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, []);

  return null;
}
