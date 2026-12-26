import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const closeButtonSrc = readFileSync(
  new URL("../close-button.tsx", import.meta.url),
  "utf8",
);
const backButtonSrc = readFileSync(
  new URL("../back-button.tsx", import.meta.url),
  "utf8",
);

const SHELL_HOVER_TEXT =
  "hover:!text-[var(--shell-text-primary)]";
const BRAND_HOVER_TEXT =
  "hover:!text-[var(--fg-on-accent)]";

describe("CloseButton / BackButton Shell-Chrome", () => {
  it("nutzt schwarzen Shell-Text auf Hover statt --fg-on-accent", () => {
    expect(closeButtonSrc).toContain(SHELL_HOVER_TEXT);
    expect(closeButtonSrc).not.toContain(BRAND_HOVER_TEXT);
    expect(backButtonSrc).toContain(SHELL_HOVER_TEXT);
    expect(backButtonSrc).not.toContain(BRAND_HOVER_TEXT);
  });

  it("vermeidet Primär-Füllung auf Hover", () => {
    expect(closeButtonSrc).not.toContain("hover:!bg-[var(--theme-brand-primary)]");
    expect(closeButtonSrc).toContain("hover:!bg-[var(--shell-nav-hover-bg)]");
  });
});
