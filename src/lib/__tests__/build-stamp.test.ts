import { describe, expect, it } from "vitest";
import { parseBuildStamp } from "@/lib/build-stamp";

describe("parseBuildStamp", () => {
  it("kürzt den Commit und behält Ref und Zeitpunkt", () => {
    expect(
      parseBuildStamp(
        JSON.stringify({
          sha: "e28c36db1a63d12c878dfb42584522228931949a",
          ref: "main",
          builtAt: "2026-10-19T02:42:37Z",
        }),
      ),
    ).toEqual({
      sha: "e28c36db1a63d12c878dfb42584522228931949a",
      short: "e28c36db",
      ref: "main",
      builtAt: "2026-10-19T02:42:37Z",
    });
  });

  it("liefert null, wenn der Stempel leer ist", () => {
    expect(parseBuildStamp("{}")).toEqual({
      sha: null,
      short: null,
      ref: null,
      builtAt: null,
    });
  });
});
