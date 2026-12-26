import type { ChatActionResult } from "@/lib/chat/chat-types";

type CleanupStep = () => void | Promise<void>;

export type FinishChatCallAfterLivekitFailureOptions = {
  finishServerCall: () => Promise<ChatActionResult>;
  disconnect: CleanupStep;
  clearActiveCall: CleanupStep;
  clearLivekitSession: CleanupStep;
  refreshIncoming: CleanupStep;
};

const MAX_SERVER_FINISH_ATTEMPTS = 2;
const IDEMPOTENT_FINISH_ERRORS = new Set([
  "not_active",
  "call_not_found",
]);

async function ignoreCleanupFailure(step: CleanupStep): Promise<void> {
  try {
    await step();
  } catch {
    // Local cleanup must continue through every step.
  }
}

export async function finishChatCallAfterLivekitFailure(
  options: FinishChatCallAfterLivekitFailureOptions,
): Promise<void> {
  try {
    for (let attempt = 0; attempt < MAX_SERVER_FINISH_ATTEMPTS; attempt += 1) {
      try {
        const result = await options.finishServerCall();
        if (
          result.ok
          || IDEMPOTENT_FINISH_ERRORS.has(result.error)
        ) {
          break;
        }
      } catch {
        // The server action is idempotent; retry at most once and contain failures.
      }
    }
  } finally {
    await ignoreCleanupFailure(options.disconnect);
    await ignoreCleanupFailure(options.clearActiveCall);
    await ignoreCleanupFailure(options.clearLivekitSession);
    await ignoreCleanupFailure(options.refreshIncoming);
  }
}
