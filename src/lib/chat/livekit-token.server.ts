import { AccessToken } from "livekit-server-sdk";
import { assertLivekitConfigured } from "@/lib/chat/livekit-config.server";

// Self-hosted LiveKit ignores revokeTokenTs. Existing room sessions can reconnect
// internally, but every new join must obtain a fresh, short-lived token.
const TOKEN_TTL_SECONDS = 2 * 60;

export function canMintLivekitTokenForParticipant(
  call: {
    participants?: ReadonlyArray<{ userId: string; state: string }>;
  },
  userId: string,
): boolean {
  return call.participants?.some(
    (participant) => (
      participant.userId === userId
      && (participant.state === "invited" || participant.state === "joined")
    ),
  ) ?? false;
}

export async function mintLivekitToken(input: {
  callId: string;
  userId: string;
  livekitRoom: string;
}): Promise<string> {
  const { apiKey, apiSecret } = assertLivekitConfigured();

  const token = new AccessToken(apiKey, apiSecret, {
    identity: input.userId,
    ttl: TOKEN_TTL_SECONDS,
  });

  token.addGrant({
    roomJoin: true,
    room: input.livekitRoom,
    canPublish: true,
    canSubscribe: true,
    canPublishData: false,
  });

  return token.toJwt();
}
