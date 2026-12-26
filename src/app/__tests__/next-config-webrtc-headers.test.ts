/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("next.config.ts WebRTC-Header", () => {
  it("erlaubt WebRTC-Medien, blockiert Geolocation und erlaubt STUN/TURN in CSP", () => {
    const source = readFileSync("next.config.ts", "utf8");
    expect(source).toContain("microphone=(self)");
    expect(source).not.toContain("microphone=()");
    expect(source).toContain("camera=(self)");
    expect(source).toContain("display-capture=(self)");
    expect(source).toContain("geolocation=()");
    expect(source).toContain("wss:");
    expect(source).toContain("stun:");
    expect(source).toContain("turn:");
  });
});
