"use server";

import { revalidatePath } from "next/cache";

import { buildSupportTicketDiagnostics } from "@/lib/support/support-ticket-diagnostics";
import {
  createSupportTicket,
  getSupportTicket,
  listSupportTickets,
  postSupportTicketMessage,
  syncSupportTicketFromHub,
} from "@/lib/support/support-tickets.server";
import type { CreateTicketInput, SupportTicketType } from "@/lib/support/support-ticket-types";

export type SupportTicketActionResult =
  | { status: "ok"; ticketId?: string; messageId?: string; synced?: number }
  | { status: "error"; code: string };

function error(code: string): SupportTicketActionResult {
  return { status: "error", code };
}

export async function createTicketAction(input: {
  type: SupportTicketType;
  module: string;
  subject: string;
  description: string;
}): Promise<SupportTicketActionResult> {
  try {
    const ctx = await import("@/lib/support/support-tickets.server").then((m) =>
      m.requireSupportContext(),
    );
    const diagnostics = await buildSupportTicketDiagnostics(ctx.tenantId, ctx.userEmail);
    const payload: CreateTicketInput = { ...input, diagnostics };
    const { ticketId } = await createSupportTicket(payload);
    revalidatePath("/support/tickets");
    return { status: "ok", ticketId };
  } catch (e) {
    return error(e instanceof Error ? e.message : "create_failed");
  }
}

export async function postTicketMessageAction(
  ticketId: string,
  body: string,
): Promise<SupportTicketActionResult> {
  try {
    if (!body.trim()) return error("body_required");
    const { messageId } = await postSupportTicketMessage(ticketId, body.trim());
    revalidatePath(`/support/tickets/${ticketId}`);
    revalidatePath("/support/tickets");
    return { status: "ok", messageId };
  } catch (e) {
    return error(e instanceof Error ? e.message : "post_failed");
  }
}

export async function syncTicketAction(ticketId: string): Promise<SupportTicketActionResult> {
  try {
    const synced = await syncSupportTicketFromHub(ticketId);
    revalidatePath(`/support/tickets/${ticketId}`);
    revalidatePath("/support/tickets");
    return { status: "ok", synced };
  } catch (e) {
    return error(e instanceof Error ? e.message : "sync_failed");
  }
}

export async function fetchTicketsAction() {
  return listSupportTickets();
}

export async function fetchTicketDetailAction(ticketId: string) {
  return getSupportTicket(ticketId);
}
