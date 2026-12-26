import "server-only";

import { removeLivekitParticipant } from "@/lib/chat/livekit-room-service.server";
import { createServiceRoleClient } from "@/lib/database/server";

export type LivekitRemovalTarget = {
  livekitRoom: string;
  userId: string;
  attempts: number;
};

type LivekitRemovalErrorCode =
  | "unavailable"
  | "timeout"
  | "configuration"
  | "livekit";

function normalizedErrorCode(error: unknown): LivekitRemovalErrorCode {
  if (error && typeof error === "object") {
    const candidate = error as { code?: unknown; name?: unknown; message?: unknown };
    if (candidate.code === "unavailable") return "unavailable";
    if (candidate.code === "deadline_exceeded" || candidate.name === "AbortError") {
      return "timeout";
    }
    if (
      typeof candidate.message === "string"
      && candidate.message.startsWith("livekit_unconfigured")
    ) {
      return "configuration";
    }
  }
  return "livekit";
}

export async function listDueLivekitRemovals(
  limit = 20,
): Promise<LivekitRemovalTarget[]> {
  const service = await createServiceRoleClient();
  const boundedLimit = Math.max(1, Math.min(Math.trunc(limit), 100));
  const { data, error } = await service.rpc(
    "chat_livekit_removal_list_due",
    { p_limit: boundedLimit },
  );
  if (error) throw new Error("livekit_removal_queue_list_failed");

  return (data ?? []).map((row: Record<string, unknown>) => ({
    livekitRoom: String(row.livekit_room),
    userId: String(row.user_id),
    attempts: Number(row.attempts ?? 0),
  }));
}

export async function ackLivekitRemoval(
  livekitRoom: string,
  userId: string,
): Promise<boolean> {
  const service = await createServiceRoleClient();
  const { data, error } = await service.rpc("chat_livekit_removal_ack", {
    p_livekit_room: livekitRoom,
    p_user_id: userId,
  });
  if (error) throw new Error("livekit_removal_queue_ack_failed");
  return data === true;
}

export async function retryLivekitRemoval(
  livekitRoom: string,
  userId: string,
  errorCode: LivekitRemovalErrorCode,
): Promise<boolean> {
  const service = await createServiceRoleClient();
  const { data, error } = await service.rpc("chat_livekit_removal_retry", {
    p_livekit_room: livekitRoom,
    p_user_id: userId,
    p_error_code: errorCode,
  });
  if (error) throw new Error("livekit_removal_queue_retry_failed");
  return data === true;
}

export async function attemptQueuedLivekitRemoval(
  livekitRoom: string,
  userId: string,
): Promise<{ status: "removed" | "queued" }> {
  try {
    await removeLivekitParticipant(livekitRoom, userId);
    await ackLivekitRemoval(livekitRoom, userId);
    return { status: "removed" };
  } catch (error) {
    try {
      await retryLivekitRemoval(
        livekitRoom,
        userId,
        normalizedErrorCode(error),
      );
    } catch {
      // The durable queue row remains available after its claim lease expires.
    }
    console.warn(
      "[chat/livekit-removal] Entfernung zur Wiederholung eingeplant.",
    );
    return { status: "queued" };
  }
}
