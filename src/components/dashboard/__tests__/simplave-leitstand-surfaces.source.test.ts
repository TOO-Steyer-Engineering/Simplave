import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { simplaveSoftRadiusHits } from "@/lib/ui/__tests__/simplave-surface-scan";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

describe("Leitstand widget chrome", () => {
  it("hält Dashboard-Widgets ohne Soft-Radius", () => {
    const hits = simplaveSoftRadiusHits(ROOT).filter(
      (hit) => !hit.file.includes("/__tests__/") && !hit.file.includes(".test."),
    );
    expect(hits).toEqual([]);
  });
});
