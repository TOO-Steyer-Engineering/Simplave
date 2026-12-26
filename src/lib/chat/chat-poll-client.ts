import type { ChatCall } from "@/lib/chat/chat-call-types";

/**
 * Polling über Route-Handler statt Server-Aktionen. Next führt Server-Aktionen
 * nacheinander aus und lässt Navigationen warten, bis sie fertig sind; ein Poll
 * auf jeder Seite hat dadurch Klicks verzögert.
 */
async function readJson<T>(input: string, init?: RequestInit): Promise<T | { ok: false; error: string }> {
  try {
    const response = await fetch(input, { cache: "no-store", credentials: "same-origin", ...init });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      return { ok: false, error: body?.error ?? `http_${response.status}` };
    }
    return (await response.json()) as T;
  } catch {
    return { ok: false, error: "network" };
  }
}

export function fetchChatUnreadCount() {
  return readJson<{ ok: true; count: number } | { ok: false; error: string }>("/api/chat/unread-count");
}

export function fetchIncomingChatCalls() {
  return readJson<{ ok: true; calls: ChatCall[] } | { ok: false; error: string }>("/api/chat/calls/incoming", {
    method: "POST",
  });
}
