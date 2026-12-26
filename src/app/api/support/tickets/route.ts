import { NextRequest, NextResponse } from "next/server";

import { buildSupportTicketDiagnostics } from "@/lib/support/support-ticket-diagnostics";
import {
  createSupportTicket,
  deriveSupportTicketSubject,
  requireSupportContext,
} from "@/lib/support/support-tickets.server";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const body = String(formData.get("body") ?? "").trim();
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);
    const typeParam = String(formData.get("type") ?? "question").trim();
    const moduleParam = String(formData.get("module") ?? "other").trim();

    if (!body && files.length === 0) {
      return NextResponse.json({ error: "body_required" }, { status: 400 });
    }

    const ctx = await requireSupportContext();
    const diagnostics = await buildSupportTicketDiagnostics(ctx.tenantId, ctx.userEmail);
    const description = body || "(Anhang)";

    const { ticketId } = await createSupportTicket(
      {
        type: typeParam as "bug" | "question" | "feature_request" | "problem" | "billing_plan" | "license_unbind_request",
        module: moduleParam,
        subject: deriveSupportTicketSubject(description),
        description,
        diagnostics,
      },
      files,
    );

    return NextResponse.json({ ticketId });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "create_failed" },
      { status: 500 },
    );
  }
}
