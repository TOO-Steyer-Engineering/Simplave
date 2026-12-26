const CHAT_CALL_LEAVE_URL = "/api/chat/calls/leave";

/** Tab-Schließen / Reload: Server Actions sind unzuverlässig — sendBeacon oder keepalive fetch. */
export function beaconLeaveChatCall(callId: string): boolean {
  const body = JSON.stringify({ callId });
  const blob = new Blob([body], { type: "application/json" });

  try {
    if (
      typeof navigator !== "undefined"
      && navigator.sendBeacon?.(CHAT_CALL_LEAVE_URL, blob)
    ) {
      return true;
    }
  } catch {
    // Fall through to keepalive fetch.
  }

  try {
    void fetch(CHAT_CALL_LEAVE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Unload cleanup is best-effort and must never escape into the UI.
  }
  return false;
}

/** @deprecated Removal Task P2.10 — use `beaconLeaveChatCall`. */
export function beaconHangupChatCall(callId: string): boolean {
  return beaconLeaveChatCall(callId);
}
