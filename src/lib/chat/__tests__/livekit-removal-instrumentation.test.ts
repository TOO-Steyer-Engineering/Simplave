import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(process.cwd(), "src", "instrumentation.ts"), "utf8");

describe("LiveKit removal instrumentation", () => {
  it("startet den Scheduler ausschließlich im Node-Runtime-Zweig", () => {
    const nodeBranch = source.slice(
      source.indexOf('process.env.NEXT_RUNTIME === "nodejs"'),
      source.indexOf('if (process.env.NODE_ENV === "production")'),
    );

    expect(nodeBranch).toMatch(
      /import\(\s*"@\/lib\/chat\/livekit-removal-scheduler\.server"\s*\)/,
    );
    expect(nodeBranch).toContain("startLivekitRemovalScheduler()");
  });
});
