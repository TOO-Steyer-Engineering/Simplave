import { describe, expect, it } from "vitest";
import { loadMainLayoutChromeParallel } from "@/lib/server/main-layout-chrome";

describe("loadMainLayoutChromeParallel", () => {
  it("startet alle Loader, bevor der erste fertig ist", async () => {
    const started: string[] = [];
    let releaseSlow: (() => void) | undefined;

    const pending = loadMainLayoutChromeParallel({
      slow: () => {
        started.push("slow");
        return new Promise<string>((resolve) => {
          releaseSlow = () => resolve("slow");
        });
      },
      fast: () => {
        started.push("fast");
        return Promise.resolve("fast");
      },
    });

    expect(started.sort()).toEqual(["fast", "slow"]);
    releaseSlow?.();
    await expect(pending).resolves.toEqual({ slow: "slow", fast: "fast" });
  });
});
