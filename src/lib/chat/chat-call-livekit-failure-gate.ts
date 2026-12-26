export type ChatCallLivekitFailureGate = {
  syncActiveCall(callId: string | null): void;
  tryClaimFailure(callId: string): boolean;
};

export function createChatCallLivekitFailureGate(): ChatCallLivekitFailureGate {
  let activeCallId: string | null = null;
  let failureClaimed = false;

  return {
    syncActiveCall(callId) {
      if (activeCallId !== callId) {
        activeCallId = callId;
        failureClaimed = false;
      }
    },
    tryClaimFailure(callId) {
      if (activeCallId !== callId) {
        activeCallId = callId;
        failureClaimed = false;
      }
      if (failureClaimed) return false;
      failureClaimed = true;
      return true;
    },
  };
}
