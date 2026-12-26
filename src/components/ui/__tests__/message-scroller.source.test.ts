/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "..", "message-scroller.tsx"),
  "utf8",
);

describe("MessageScroller overflow", () => {
  it("clippt Hover-Overlays nicht per content-visibility oder contain-paint", () => {
    expect(source).not.toContain("content-visibility:auto");
    expect(source).not.toContain("contain-intrinsic-size");
    expect(source).not.toContain("contain-content");
    expect(source).toContain("overflow-visible");
  });
});
