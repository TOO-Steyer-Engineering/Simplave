import "server-only";

import { RoomServiceClient, ServerError } from "livekit-server-sdk";

import { assertLivekitConfigured } from "@/lib/chat/livekit-config.server";

function roomServiceUrl(wsUrl: string): string {
  const url = new URL(wsUrl);
  url.protocol = url.protocol === "wss:" ? "https:" : "http:";
  url.pathname = "/";
  url.search = "";
  url.hash = "";
  return url.toString();
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof ServerError && error.code === "not_found";
}

export async function removeLivekitParticipant(
  livekitRoom: string,
  userId: string,
): Promise<void> {
  const config = assertLivekitConfigured();
  const roomService = new RoomServiceClient(
    roomServiceUrl(config.wsUrl),
    config.apiKey,
    config.apiSecret,
  );

  try {
    await roomService.removeParticipant(livekitRoom, userId);
  } catch (error) {
    if (isNotFoundError(error)) {
      return;
    }
    throw error;
  }
}
