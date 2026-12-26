import { NextRequest, NextResponse } from "next/server";

import { postSupportTicketMessage } from "@/lib/support/support-tickets.server";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ ticketId: string }> },
) {
  try {
    const { ticketId } = await context.params;
    const formData = await req.formData();
    const body = String(formData.get("body") ?? "").trim();
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);

    if (!body && files.length === 0) {
      return NextResponse.json({ error: "body_required" }, { status: 400 });
    }

    const { messageId } = await postSupportTicketMessage(ticketId, body || "—", files);
    return NextResponse.json({ messageId });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "post_failed" },
      { status: 500 },
    );
  }
}
