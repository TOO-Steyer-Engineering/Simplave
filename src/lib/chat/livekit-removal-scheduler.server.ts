import "server-only";

import {
  attemptQueuedLivekitRemoval,
  listDueLivekitRemovals,
} from "@/lib/chat/livekit-removal-queue.server";

const CHECK_INTERVAL_MS = 30_000;
const BATCH_SIZE = 20;

let timer: NodeJS.Timeout | null = null;
let isRunning = false;

export async function runLivekitRemovalQueueOnce(): Promise<void> {
  if (isRunning) return;
  isRunning = true;

  try {
    const targets = await listDueLivekitRemovals(BATCH_SIZE);
    for (const target of targets) {
      await attemptQueuedLivekitRemoval(target.livekitRoom, target.userId);
    }
  } catch {
    console.warn("[chat/livekit-removal] Queue-Durchlauf fehlgeschlagen.");
  } finally {
    isRunning = false;
  }
}

export function startLivekitRemovalScheduler(): void {
  if (timer) return;
  void runLivekitRemovalQueueOnce();
  timer = setInterval(() => {
    void runLivekitRemovalQueueOnce();
  }, CHECK_INTERVAL_MS);
  timer.unref?.();
}
