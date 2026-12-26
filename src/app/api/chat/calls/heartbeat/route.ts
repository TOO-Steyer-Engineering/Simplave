import { handleHeartbeatChatCallRequest } from "@/lib/chat/chat-call-route.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  return handleHeartbeatChatCallRequest(request);
}
