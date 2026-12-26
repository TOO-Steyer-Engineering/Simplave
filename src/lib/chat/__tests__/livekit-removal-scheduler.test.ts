import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listDueLivekitRemovals: vi.fn(),
  attemptQueuedLivekitRemoval: vi.fn(),
}));

vi.mock("@/lib/chat/livekit-removal-queue.server", () => ({
  listDueLivekitRemovals: mocks.listDueLivekitRemovals,
  attemptQueuedLivekitRemoval: mocks.attemptQueuedLivekitRemoval,
}));

import { runLivekitRemovalQueueOnce } from "@/lib/chat/livekit-removal-scheduler.server";

const TARGET = {
  livekitRoom: "easyerp-call-0f1e2d3c-4b5a-4678-9abc-def012345678",
  userId: "11111111-1111-4111-8111-111111111111",
  attempts: 1,
};

describe("LiveKit removal scheduler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listDueLivekitRemovals.mockResolvedValue([]);
    mocks.attemptQueuedLivekitRemoval.mockResolvedValue({ status: "removed" });
  });

  it("verarbeitet einen begrenzten fälligen Batch", async () => {
    mocks.listDueLivekitRemovals.mockResolvedValue([TARGET]);

    await runLivekitRemovalQueueOnce();

    expect(mocks.listDueLivekitRemovals).toHaveBeenCalledWith(20);
    expect(mocks.attemptQueuedLivekitRemoval).toHaveBeenCalledWith(
      TARGET.livekitRoom,
      TARGET.userId,
    );
  });

  it("ist single-flight und startet keinen parallelen Claim", async () => {
    let resolveList!: (value: typeof TARGET[]) => void;
    mocks.listDueLivekitRemovals.mockImplementation(
      () => new Promise((resolve) => {
        resolveList = resolve;
      }),
    );

    const first = runLivekitRemovalQueueOnce();
    const second = runLivekitRemovalQueueOnce();

    expect(mocks.listDueLivekitRemovals).toHaveBeenCalledTimes(1);
    await expect(second).resolves.toBeUndefined();
    resolveList([]);
    await first;
  });

  it("fängt Scheduler-Fehler detailfrei ab", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.listDueLivekitRemovals.mockRejectedValue(
      new Error("database-secret-detail"),
    );

    await expect(runLivekitRemovalQueueOnce()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      "[chat/livekit-removal] Queue-Durchlauf fehlgeschlagen.",
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("database-secret-detail");
  });
});
