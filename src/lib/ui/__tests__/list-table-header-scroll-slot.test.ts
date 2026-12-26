import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LIST_TABLE_HEADER_SCROLL_SLOT } from "@/lib/ui/list-table-patterns";

describe("LIST_TABLE_HEADER_SCROLL_SLOT", () => {
  it("is hidden by an unlayered globals.css rule so the global * scrollbar cannot show on the header", () => {
    const css = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");
    expect(css).toContain(`[data-slot="${LIST_TABLE_HEADER_SCROLL_SLOT}"]`);
    expect(css).toContain("[data-slot=\"app-table-header-scroll\"]::-webkit-scrollbar");
    expect(css).toMatch(/\[data-slot="app-table-header-scroll"\][\s\S]*scrollbar-width:\s*none/);
  });
});
