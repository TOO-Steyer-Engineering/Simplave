import { handleLeaveChatCallRequest } from "@/lib/chat/chat-call-route.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** @deprecated Removal Task P2.10 — use `/api/chat/calls/leave`. */
export async function POST(request: Request): Promise<Response> {
  return handleLeaveChatCallRequest(request);
}
