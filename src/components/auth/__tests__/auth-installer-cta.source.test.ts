import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Auth installer CTA CSS", () => {
  it("setzt installer-primary-solid auf feste Hintergrundtöne ohne bg-primary", () => {
    const css = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");
    expect(css).toContain("--installer-cta-bg: #0a1638");
    expect(css).toContain("--installer-cta-fg: #ffffff");
    expect(css).toMatch(
      /\.ui-installer-surface[\s\S]*:where\(button, a\)\.installer-primary-solid,/,
    );
    expect(css).not.toMatch(/installer-primary-solid\.bg-primary/);
  });
});
