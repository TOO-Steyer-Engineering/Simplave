import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTEXT_TABS_SCROLL_SLOT } from "@/components/nav/ContextTabs";

describe("CONTEXT_TABS_SCROLL_SLOT", () => {
  it("is hidden by an unlayered globals.css rule so the global * scrollbar cannot show on tab bars", () => {
    const css = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");
    expect(css).toContain(`[data-slot="${CONTEXT_TABS_SCROLL_SLOT}"]`);
    expect(css).toContain(`[data-slot="${CONTEXT_TABS_SCROLL_SLOT}"]::-webkit-scrollbar`);
    expect(css).toMatch(
      new RegExp(
        `\\[data-slot="${CONTEXT_TABS_SCROLL_SLOT}"\\][\\s\\S]*scrollbar-width:\\s*none`,
      ),
    );
  });
});
