import { describe, expect, it } from "vitest";

import { createSerializedLoop } from "./serialized-loop.js";

describe("createSerializedLoop", () => {
  it("laesst ueberlappende schedule-Aufrufe nicht parallel laufen", async () => {
    let concurrent = 0;
    let maxConcurrent = 0;
    let inflight = 0;

    const loop = createSerializedLoop(async () => {
      concurrent += 1;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      await new Promise((resolve) => setTimeout(resolve, 20));
      concurrent -= 1;
      inflight += 1;
      return inflight < 2;
    });

    loop.schedule();
    loop.schedule();
    await new Promise((resolve) => setTimeout(resolve, 80));

    expect(maxConcurrent).toBe(1);
    expect(inflight).toBeGreaterThanOrEqual(2);
  });
});
